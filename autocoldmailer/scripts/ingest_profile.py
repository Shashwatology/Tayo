"""
TAYO profile ingestion from a local file.

Stores a hand-written profile for an account that already exists (create the
account first with POST /api/v1/auth/signup). This script never creates one.

The profile is read from a JSON file that stays on this machine. The default
place, data/private/profile.json, is ignored by git. The file data/profile.json
in the repository is a made-up example that shows the format: copy it to
data/private/profile.json and fill in your own details there.

Usage:
    python scripts/ingest_profile.py --email you@example.org
    python scripts/ingest_profile.py --email you@example.org --profile path/to/profile.json --resume path/to/cv.pdf

When an option is left out, these environment variables are used:
    TAYO_PROFILE_EMAIL   address of the account that owns the profile
    TAYO_PROFILE_PATH    profile file (default: data/private/profile.json)
    TAYO_RESUME_PATH     optional resume or CV to store with the profile
"""

import argparse
import json
import os
import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from app.access import primary_organization_id  # noqa: E402
from app.agents.profile.parser import DocumentParser  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Education,
    Experience,
    Preference,
    Profile,
    ProfileDocument,
    ProfileEvidence,
    Project,
    Publication,
    ResearchInterest,
    Skill,
    User,
)

DEFAULT_PROFILE_PATH = root_dir / "data" / "private" / "profile.json"
EXAMPLE_PROFILE_PATH = root_dir / "data" / "profile.json"


def _as_dict(item, text_key: str) -> dict:
    """Entries may be written as a plain string or as an object."""
    return item if isinstance(item, dict) else {text_key: str(item)}


def ingest(email: str, profile_path: Path, resume_path: Path | None) -> int:
    if not profile_path.exists():
        print(f"Profile file not found: {profile_path}")
        print(f"Copy the example {EXAMPLE_PROFILE_PATH} to {DEFAULT_PROFILE_PATH} and fill in your own details.")
        return 1
    if profile_path.resolve() == EXAMPLE_PROFILE_PATH.resolve():
        print("data/profile.json is the made-up example. Put your own profile in data/private/profile.json.")
        return 1

    data = json.loads(profile_path.read_text(encoding="utf-8"))

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            print(f"No account with the address {email}. Sign up first, then run this script again.")
            return 1

        profile = db.query(Profile).filter(Profile.user_id == user.id).first()
        if not profile:
            profile = Profile(user_id=user.id, organization_id=primary_organization_id(db, user), canonical_version=1)
            db.add(profile)
            db.flush()
        else:
            profile.canonical_version = int(profile.canonical_version or 1) + 1
        profile.headline = data.get("headline") or profile.headline or "Candidate Profile"
        profile.summary = data.get("summary") or profile.summary
        profile.is_complete = True

        # Replace what was stored before with what the file says now
        for model in (Skill, Project, Education, Experience, ResearchInterest, Publication, ProfileEvidence):
            db.query(model).filter(model.profile_id == profile.id).delete()
        db.query(Preference).filter(Preference.profile_id == profile.id).delete()

        document_id = None
        if resume_path is not None:
            parsed = DocumentParser.parse(resume_path.read_bytes(), resume_path.name)
            document = ProfileDocument(
                profile_id=profile.id,
                document_type=parsed.document_type,
                file_name=resume_path.name,
                raw_text=parsed.raw_text,
            )
            db.add(document)
            db.flush()
            document_id = document.id

        skills = [str(s) for s in data.get("technical_skills", [])]
        for name in skills:
            db.add(Skill(profile_id=profile.id, name=name, normalized_name=name.lower().strip()))
            db.add(ProfileEvidence(
                profile_id=profile.id,
                claim_type="SKILL",
                claim_text=f"Lists the skill {name}",
                source_document_id=document_id,
                source_excerpt="Listed in the owner's own profile file.",
            ))

        for position, topic in enumerate(data.get("research_interests", []), start=1):
            db.add(ResearchInterest(profile_id=profile.id, topic=str(topic), priority=position))

        for item in data.get("education", []):
            entry = _as_dict(item, "degree")
            db.add(Education(
                profile_id=profile.id,
                degree=entry.get("degree", "Degree"),
                field_of_study=entry.get("field_of_study"),
                institution=entry.get("institution", "Unknown"),
            ))

        for item in data.get("research_experience", []):
            entry = _as_dict(item, "title")
            db.add(Experience(
                profile_id=profile.id,
                title=entry.get("title", "Research experience"),
                organization_name=entry.get("organization", "Unknown"),
                description=entry.get("description"),
            ))

        for item in data.get("projects", []):
            entry = _as_dict(item, "name")
            db.add(Project(profile_id=profile.id, name=entry.get("name", "Project"), description=entry.get("description")))

        for item in data.get("publications", []):
            entry = _as_dict(item, "title")
            db.add(Publication(
                profile_id=profile.id,
                title=entry.get("title", "Untitled"),
                venue=entry.get("venue"),
                publication_year=entry.get("year"),
                authors_json=json.dumps(entry["authors"]) if entry.get("authors") else None,
            ))

        preferred = data.get("preferred_opportunity_types", [])
        if preferred:
            db.add(Preference(profile_id=profile.id, target_roles_json=json.dumps(preferred)))

        db.commit()

        print("Profile stored.")
        print(f"  Skills: {len(skills)}")
        print(f"  Research interests: {len(data.get('research_interests', []))}")
        print(f"  Education records: {len(data.get('education', []))}")
        print(f"  Experience records: {len(data.get('research_experience', []))}")
        print(f"  Projects: {len(data.get('projects', []))}")
        print(f"  Publications: {len(data.get('publications', []))}")
        print(f"  Resume stored: {'yes' if document_id else 'no'}")
        return 0
    finally:
        db.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="Store a profile from a local JSON file for an existing account.")
    parser.add_argument("--email", default=os.getenv("TAYO_PROFILE_EMAIL"), help="Address of the account that owns the profile.")
    parser.add_argument("--profile", default=os.getenv("TAYO_PROFILE_PATH"), help="Profile JSON file (default: data/private/profile.json).")
    parser.add_argument("--resume", default=os.getenv("TAYO_RESUME_PATH"), help="Optional resume or CV file to store with the profile.")
    args = parser.parse_args()

    if not args.email:
        parser.error("give --email or set TAYO_PROFILE_EMAIL")

    profile_path = Path(args.profile) if args.profile else DEFAULT_PROFILE_PATH
    resume_path = Path(args.resume) if args.resume else None
    if resume_path is not None and not resume_path.exists():
        print(f"Resume file not found: {resume_path}")
        return 1
    return ingest(args.email, profile_path, resume_path)


if __name__ == "__main__":
    sys.exit(main())

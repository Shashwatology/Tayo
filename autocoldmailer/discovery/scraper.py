import re

import httpx
from bs4 import BeautifulSoup


def extract_emails(text: str) -> list[str]:
    email_pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
    return re.findall(email_pattern, text)

async def scrape_faculty_page(url: str) -> list[dict]:
    """Scrapes a given faculty directory page to find contacts."""
    contacts = []
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, timeout=10.0)
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')

                # Generic heuristic scraper for emails
                text = soup.get_text()
                emails = extract_emails(text)
                emails = list(set(emails))

                for email in emails:
                    # In a production version, we'd use an LLM or specific CSS selectors
                    # to extract the actual name and research area.
                    name = email.split('@')[0].replace('.', ' ').title()
                    contacts.append({
                        "name": name,
                        "email": email,
                        "email_source_url": url,
                        "contact_type": "Professor",
                        "research_area": "Unknown" # To be filled by research module
                    })
    except Exception as e:
        print(f"Error scraping {url}: {e}")

    return contacts

"""Render the Tayo pilot handover. Install reportlab and Pillow, then run this file."""
from html import escape
from pathlib import Path
from io import BytesIO
import argparse
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
WEB = ROOT / "tayo-web"
W, H = 595, 842
INK, GREY, PAPER, RED, LINE = "#202720", "#545C55", "#F7F5EE", "#AC4126", "#C9CABD"
parser = argparse.ArgumentParser()
parser.add_argument("--release", default="https://tayo-topaz.vercel.app", help="Public Tayo product URL")
args = parser.parse_args()
canvas = Canvas(str(HERE / "Tayo-handover.pdf"), pagesize=(W, H), pageCompression=1)
canvas.setTitle("Tayo | Product, investment and engineering handover")
canvas.setAuthor("Tayo")
canvas.setSubject("Candidate Studio and InterviewShield pilot delivery")
def box(x, y, w, h, fill):
    canvas.setFillColor(colors.HexColor(fill))
    canvas.rect(x, H-y-h, w, h, fill=1, stroke=0)
def line(x, y, width):
    canvas.setStrokeColor(colors.HexColor(LINE))
    canvas.setLineWidth(.55)
    canvas.line(x,H-y,x+width,H-y)
def words(s, x, y, width, size=11, leading=15, color=INK, font="Helvetica"):
    style = ParagraphStyle("t",fontName=font,fontSize=size,leading=leading,textColor=colors.HexColor(color),
                           alignment=TA_LEFT,spaceAfter=0,allowWidows=0,allowOrphans=0)
    p=Paragraph(s,style)
    _, height=p.wrap(width,1500)
    if y+height > 807: raise ValueError(f"Text overflow at {s[:32]} on {canvas.getPageNumber()}")
    p.drawOn(canvas,x,H-y-height)
    return y+height
def tag(s,x,y,w=500):
    return words(escape(s.upper()),x,y,w,8.5,11,RED,"Courier-Bold")
def spread(title, sub, n):
    box(0,0,W,H,PAPER)
    words("Tayo.",38,22,110,24,28,INK,"Times-Bold")
    words("PRODUCT HANDOVER   /   NOV 2026",323,28,235,9,12,GREY,"Courier")
    line(38,60,519)
    tag(sub,38,81)
    words(title,38,102,520,38,41,INK,"Times-Roman")
    line(38,797,519)
    words("TAYO   /   PILOT EDITION",38,798,275,7,8,GREY,"Courier")
    words(str(n)+" / 5",527,798,35,7,8,GREY,"Courier")
def pic(path,x,y,w,h):
    with Image.open(path) as raw:
        im=raw.convert("RGB"); im.thumbnail((1800,1500))
        data=BytesIO();im.save(data,format="JPEG",quality=91);data.seek(0)
        canvas.drawImage(ImageReader(data),x,H-y-h,w,h,mask="auto")
def item(k,b,x,y,width=519):
    top=words(escape(k),x,y,width,15,18,INK,"Helvetica-Bold")
    return words(b,x,top+4,width,10.5,14.5,GREY)
def link(label,url):
    return f'<link href="{escape(url,quote=True)}" color="{RED}"><u>{escape(label)}</u></link>'
repo="https://github.com/Shashwatology/Tayo"

spread("From résumé to interview.","Investment brief",1)
words("Tayo gives a candidate one place to turn real experience into a targeted application and prepare for the callback. InterviewShield gives the hiring team a shared record of consent, preflight and follow-up questions.",38,159,515,13,18)
pic(WEB/"docs/design/home-desktop.png",38,235,519,324.4)
line(38,578,519)
item("Who pays first","Test InterviewShield with Indian IT services firms and GCCs running recurring technical interviews. Talent acquisition owns the pilot. Security, procurement and candidates influence rollout.",38,594,247)
item("What could set it apart","Trace a CV claim to its source, carry it into role-specific practice, then measure callbacks by CV version and channel. Test whether employers pay for a candidate-visible review process.",309,594,248)
tag("Commercial hypothesis",38,718)
words("INR 500 per completed interview × 300 interviews/month = INR 150,000 monthly billings for one illustrative account, before tax, discounts, provider charges and support. Validate price and margin in paid pilots.",38,738,519,10.5,14.2)
canvas.showPage()

spread("A candidate’s path through Tayo.","Candidate Studio",2)
tag("01   Master profile",38,165)
item("Start with the résumé","Text-based PDF or pasted text becomes an editable profile with a career map and STAR story bank. The candidate chooses device persistence or account storage.",38,185,248)
tag("02   Find an opening",314,165)
item("Read the employer’s posting","Browse live Greenhouse and Lever boards or import an opening. Coverage links job requirements to existing experience and identifies gaps for study.",314,185,243)
pic(WEB/"docs/design/candidate-studio-desktop.png",38,294,519,338.6)
tag("03   Apply and follow up",38,655)
words("Prepare a CV and letter, review autofilled contact fields, and track the role. Gmail can suggest a stage change or send a reviewed message. Calendar creates a private event with permission.",38,675,248,10.5,14.5)
tag("04   Prepare and decide",314,655)
words("Download a study guide or generate a short briefing video. Rehearse role and DSA questions, compare INR offers, estimate notice buyout and draft a resignation. Employer questions are practice prompts.",314,675,243,10.5,14.5)
words("Platform references   "+link("Greenhouse Job Board API","https://docs.greenhouse.io/job-board.html")+"     "+link("Lever Postings API","https://github.com/lever/postings-api"),38,767,519,8.5,12,GREY)
canvas.showPage()

spread("A review both people can read.","InterviewShield",3)
words("Choose browser mode for a consent-led session or desktop mode to require a fresh app-name report before starting the Tayo room. The candidate can inspect the report and withdraw.",38,159,519,12,17)
pic(HERE/"screens/shield-1440.png",38,218,519,324.4)
tag("Security boundary",38,563)
words("Firebase verifies the host and its pilot claim. A private invitation gives the candidate a separate role. Only the host can erase the record. Shared access expires at seven days and Firestore TTL handles later physical deletion.",38,584,248,10.5,14.5)
tag("What the signal supports",314,563)
words("The checker matches five app names. Candidates can share virtual-input observations and, on Windows, a count of queryable protected windows. Both native builds pass CI. Distribution signing and detection trials remain open.",314,584,243,10.5,14.5)
line(38,692,519)
words("Meeting integration",38,705,519,14,18,INK,"Helvetica-Bold")
words("A configured pilot host can invite the Recall observer to a supported call. Signed lifecycle notifications add attendance events. Media recording is disabled. End-to-end provider acceptance requires a real meeting.",38,729,519,10.5,14.5,GREY)
words(link("Recall recording control","https://docs.recall.ai/docs/recording-control")+"     "+link("Firestore retention","https://firebase.google.com/docs/firestore/ttl"),38,776,519,8.5,11)
canvas.showPage()

spread("Release and pilot decisions.","Engineering & validation",4)
item("Run the delivery","Use Node 24 from tayo-web. Run npm ci, npm test, npm run build and npm run start. Vercel uses tayo-web as its root. The original Python research API runs separately with its own signing key, database and CORS origins.",38,163)
item("Activate the accounts","Configure Firebase Google sign-in, approved domains, Firestore rules and TTL. Add the recurring INR Stripe price, webhook secret and billing portal. Gmail and Calendar request permissions at the point of use. Recall and desktop signing use separate provider accounts.",38,236)
line(38,317,519)
tag("Verification",38,336)
words("Production Next.js build, browser journeys at desktop and phone sizes, local PDF import, real ATS reads, CV and guide export, session erasure, Firebase emulator access boundaries, signed billing fixtures and legacy Python regression tests. Real provider payments, OAuth actions and live meeting admission still require owner activation.",38,357,519,10.7,15)
line(38,429,519)
tag("Market evidence",38,448)
words("Simplify already combines matching, tracking, autofill and supported submissions. Talview sells live interview verification. Test whether traceable applications, India-specific offer preparation and reviewable interview evidence improve hiring outcomes enough to win a contract.",38,470,519,10.7,15)
words(link("Simplify FAQ","https://simplify.jobs/faq")+"     "+link("Talview","https://www.talview.com/en/")+"     "+link("HackerRank Interview","https://www.hackerrank.com/products/interview/")+"     "+link("Truely","https://www.betruely.com/"),38,525,519,9,12)
line(38,553,519)
tag("Pilot ask",38,571)
words("Interview 15 talent leads. Recruit 3–5 hiring partners and 1–2 colleges. Test INR 300–800 per interview and INR 499/month for Studio Plus. Measure install completion, false positives by OS, candidate appeals, callbacks by CV version and paid conversions. The detection and conversion figures in the product brief are targets.",38,594,519,11,15.5)
box(38,681,519,87,"#E9E9DD")
words("Delivery index",52,694,480,15,18,INK,"Helvetica-Bold")
words("README.md  /  docs/delivery/PILOT.md  /  tayo-web/.env.example<br/>tayo-web/docs/accounts-and-billing.md  /  checker/  /  extension/",52,722,487,8.3,13,GREY,"Courier")
urls=link("GitHub repository",repo)
if args.release: urls+="     "+link("Open Tayo on Vercel",args.release)
words(urls,38,776,519,8.7,10)
canvas.showPage()
spread("What is ready to operate.","Release ledger",5)
item("Runs with the code","Candidate Studio, public job discovery, local exports, browser autofill, briefing video, offer comparison and the InterviewShield rehearsal. Selected Indian employer boards include Groww and Meesho. An application on LinkedIn, Naukri or an employer portal still needs its owner’s submission.",38,162)
item("Needs provider activation","Owner credentials and domain approval activate Google sign-in, Gmail, Calendar, cross-device saves, Stripe subscriptions and Recall. Deploy account rules and TTL policies. Issue the pilot host claim from the Admin SDK. A real sign-in, checkout, cancellation and meeting admission are still launch tests.",38,245)
item("Needs product or partner work","Signed Windows and notarized macOS release; validated near-real-time device evidence; licensed Indian job-portal integrations, approved submission APIs, institutional seats, employer ATS sync, market salary benchmarks and calibrated mock feedback. Applicant-side video generation stays local.",38,332)
line(38,417,519)
tag("Competitive reference set",38,435)
words("Résumé and job search   "+link("Teal","https://www.tealhq.com/tools/job-tracker")+"  /  "+link("Jobscan","https://www.jobscan.co/")+"  /  "+link("Kickresume","https://www.kickresume.com/en/")+"  /  "+link("Careerflow","https://www.careerflow.ai/")+"  /  "+link("Huntr","https://huntr.co/"),38,457,519,10.2,14)
words("Application assistants   "+link("Simplify","https://simplify.jobs/faq")+"  /  "+link("LazyApply","https://lazyapply.com/"),38,483,519,10.2,14)
words("Live assistants   "+link("ParakeetAI","https://www.parakeet-ai.com/")+"  /  "+link("Cluely","https://cluely.com/")+"  /  "+link("Interview Coder","https://www.interviewcoder.co/")+"  /  "+link("Final Round AI","https://www.finalroundai.com/")+"  /  "+link("LockedIn AI","https://www.lockedinai.com/"),38,509,519,10.2,14)
words("Hiring teams   "+link("Truely","https://www.betruely.com/")+"  /  "+link("Talview","https://www.talview.com/en/")+"  /  "+link("HackerRank","https://www.hackerrank.com/products/interview/")+"  /  "+link("Mercer Mettl","https://mettl.com/"),38,535,519,10.2,14)
line(38,570,519)
tag("First paid pilot",38,587)
words("Weeks 0–2: validate buyer, price and candidate acceptance. Weeks 2–8: sign the checkers and calibrate with labelled cases. Weeks 8–12: compare completed interviews, disputes and paid conversion. In parallel, measure candidate callbacks by CV version and channel in one or two college cohorts.",38,608,519,11,15.5)
box(38,694,519,74,"#E9E9DD")
words("Pilot release rule",52,705,480,14,18,INK,"Helvetica-Bold")
words("Review false positives with candidates and evaluators. Agree retention, data regions and accommodations before anyone uses a signal in a real hiring decision.",52,730,478,10.2,14,GREY)
canvas.showPage()
canvas.save()

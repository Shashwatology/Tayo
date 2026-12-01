// A made-up résumé and three made-up postings, modelled on the reviewer's test of 29 November 2026:
// a backend engineer in payments against a role that should match well, one that should match in
// part and one that should not match. Nobody here is real.
export const cv = `Meera Iyer
Backend engineer · Pune · meera.iyer@example.test

SUMMARY
Backend engineer with 4 years building payment systems in Python.

SKILLS
Python, FastAPI, Django, PostgreSQL, Redis, AWS, Docker, Kubernetes, Linux, Git, pytest, Terraform

EXPERIENCE
Senior Backend Engineer, Paywell — Pune
Jan 2025 – Present
- Built the UPI collections service in FastAPI and PostgreSQL that handles 2M UPI transactions a day, cutting manual review by 70%.
- Cut p99 latency of the ledger API from 480 ms to 120 ms by adding Redis caching and fixing N+1 queries.
- Wrote pytest suites and a canary deploy on Kubernetes that halved failed releases.

Backend Engineer, Kirana Cloud
Dec 2022 – Dec 2024
- Designed APIs for merchant onboarding in Django used by 40,000 stores.
- Moved batch reconciliation jobs to AWS, saving 12 hours of manual work a week.

EDUCATION
B.Tech, Computer Science — College of Engineering Pune, 2022
`;

export const strong = {
  id: "jd1",
  role: "Senior Backend Engineer, Payments",
  company: "Orbital Ledger",
  location: "Pune",
  url: "",
  description: `Orbital Ledger is hiring a Senior Backend Engineer, Payments.
You will design APIs for our ledger and settlement services.
Requirements:
- 4+ years building backend services in Python
- FastAPI or Django, PostgreSQL and Redis
- AWS, Docker and Kubernetes in production
- Strong testing habits (pytest) and CI/CD
- Experience with payments or UPI is a plus`,
};

export const partial = {
  id: "jd2",
  role: "Data Engineer",
  company: "Quillstream Analytics",
  location: "Bengaluru",
  url: "",
  description: `Quillstream Analytics is hiring a Data Engineer.
You will build batch and streaming pipelines.
Requirements:
- 6+ years in data engineering
- Spark, Kafka and Airflow in production
- Snowflake and dbt for modelling
- Strong Python and SQL
- Dashboards in Tableau
- Experience with Temporal and Flink is a plus`,
};

export const mismatch = {
  id: "jd3",
  role: "Senior Product Designer",
  company: "Fernhill Studio",
  location: "Remote",
  url: "",
  description: `Fernhill Studio is hiring a Senior Product Designer.
- 5+ years of product design for consumer apps
- Figma, prototyping and design systems
- Plan and run usability testing and user research
- Work with engineers who use Linux`,
};

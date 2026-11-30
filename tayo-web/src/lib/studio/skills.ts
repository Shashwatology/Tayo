/**
 * The skills Tayo can recognise in a résumé or a job posting, and the ways each one is written.
 *
 * Every entry is [name, field, spellings, what it also shows]. A spelling is matched as a whole
 * term, never inside a longer word, so "ux" is not found in "Linux" and "java" not in "javascript".
 *   plain text   any letter case
 *   "!Text"      this exact letter case, for names that are also ordinary words (Go, Swift, Excel)
 *   "=pattern"   a regular expression, any letter case
 *   "!=pattern"  a regular expression, exact letter case
 *
 * "What it also shows" is used for the résumé only: someone who lists FastAPI has shown Python, and
 * someone who lists PostgreSQL has shown SQL. A posting is read literally: it asks for what it names.
 *
 * Words that are skills in one sentence and ordinary verbs in the next ("design", "testing",
 * "writing", "strategy", "operations") are only matched in a phrase that makes the meaning plain.
 */
export type Field =
  | "software"
  | "data"
  | "design"
  | "product"
  | "finance"
  | "growth"
  | "operations"
  | "general";

type Entry = readonly [
  name: string,
  field: Field,
  spellings: readonly string[],
  shows?: readonly string[],
];

/**
 * A one-letter or everyday-word name counts only where it stands in a list or after "in", "with" or
 * "using". `unless` is what must not follow it: "TS/SCI" is a security clearance, not TypeScript.
 */
const listed = (name: string, unless = "") =>
  "!=(?<=(?:^|[,;/(|•·:]|\\b(?:and|or|in|with|using)\\b)\\s?)" +
  name +
  (unless ? "(?!" + unless + ")" : "") +
  "(?=\\s?(?:[,;/)|•·.]|$|\\s(?:and|or|programming|language)\\b))";

const vocabulary: readonly Entry[] = [
  // Languages
  ["JavaScript", "software", ["javascript", "=(?<!\\.)js", "ecmascript", "es6"]],
  ["TypeScript", "software", ["typescript", listed("TS", "/SCI")], ["JavaScript"]],
  ["Python", "software", ["python", "python3"]],
  ["Java", "software", ["java", "jvm"]],
  ["C", "software", ["c programming", "c language", "embedded c", "ansi c", "c/c++", listed("C")]],
  ["C++", "software", ["c++", "cpp", "c/c++"]],
  ["C#", "software", ["c#", "csharp", "c sharp"]],
  ["Go", "software", ["golang", "go programming", "go language", listed("Go")]],
  ["Rust", "software", ["!Rust", "rustlang"]],
  ["Ruby", "software", ["ruby"]],
  ["PHP", "software", ["php"]],
  ["Kotlin", "software", ["kotlin"]],
  ["Swift", "software", ["!Swift", "swiftui"]],
  ["Scala", "software", ["scala"]],
  ["R", "data", ["r programming", "r language", "rstudio", "tidyverse", "ggplot", "ggplot2", listed("R")]],
  ["MATLAB", "data", ["matlab", "simulink"]],
  ["Dart", "software", ["!Dart"]],
  ["Bash", "software", ["bash", "zsh", "shell scripting", "shell scripts", "shell script"]],
  ["PowerShell", "software", ["powershell"]],
  ["SQL", "data", ["sql", "pl/sql", "t-sql", "tsql"]],
  ["Solidity", "software", ["solidity", "smart contracts"]],
  ["Objective-C", "software", ["objective-c", "objc"]],
  ["VBA", "data", ["vba", "excel macros"]],

  // Web and mobile
  ["React", "software", ["react", "reactjs", "react.js"], ["JavaScript", "Frontend"]],
  ["Next.js", "software", ["next.js", "nextjs"], ["React", "JavaScript", "Frontend"]],
  ["Vue", "software", ["vue", "vuejs", "vue.js", "nuxt"], ["JavaScript", "Frontend"]],
  ["Angular", "software", ["angular", "angularjs"], ["JavaScript", "Frontend"]],
  ["Svelte", "software", ["svelte", "sveltekit"], ["JavaScript", "Frontend"]],
  ["Redux", "software", ["redux", "zustand", "mobx"]],
  ["HTML", "software", ["html", "html5"]],
  ["CSS", "software", ["css", "css3", "sass", "scss", "styled-components"]],
  ["Tailwind CSS", "software", ["tailwind", "tailwindcss", "tailwind css"], ["CSS"]],
  ["Frontend", "software", ["frontend", "front-end", "front end", "web development", "web applications"]],
  ["Web accessibility", "software", ["accessibility", "a11y", "wcag", "=screen readers?", "!ARIA"]],
  ["Build tooling", "software", ["webpack", "vite", "rollup", "babel", "esbuild"]],
  ["jQuery", "software", ["jquery"]],
  ["D3", "software", ["d3", "d3.js"]],
  ["WebGL", "software", ["webgl", "three.js", "threejs"]],
  ["WebSockets", "software", ["=websockets?", "socket.io", "server-sent events"]],
  ["GraphQL", "software", ["graphql", "apollo"], ["APIs"]],
  ["React Native", "software", ["react native"], ["React", "JavaScript", "Mobile development"]],
  ["Flutter", "software", ["flutter"], ["Dart", "Mobile development"]],
  ["Android", "software", ["android", "jetpack compose", "android studio"], ["Mobile development"]],
  ["iOS", "software", ["ios", "xcode", "uikit"], ["Mobile development"]],
  ["Mobile development", "software", ["mobile development", "mobile app development", "=mobile apps?", "mobile engineering"]],

  // Servers and services
  ["Node.js", "software", ["node.js", "nodejs", "node js"], ["JavaScript", "Backend"]],
  ["Express", "software", ["express.js", "expressjs", "express js"], ["Node.js", "JavaScript", "Backend"]],
  ["NestJS", "software", ["nestjs", "nest.js"], ["Node.js", "TypeScript", "JavaScript", "Backend"]],
  ["FastAPI", "software", ["fastapi"], ["Python", "APIs", "Backend"]],
  ["Django", "software", ["django", "django rest framework", "!DRF"], ["Python", "Backend"]],
  ["Flask", "software", ["!Flask", "flask api"], ["Python", "Backend"]],
  ["Spring Boot", "software", ["spring boot", "springboot", "spring framework", "spring mvc", "spring cloud", "spring security"], ["Java", "Backend"]],
  [".NET", "software", [".net", "dotnet", "asp.net", "asp.net core", ".net core"], ["C#", "Backend"]],
  ["Ruby on Rails", "software", ["ruby on rails", "rails"], ["Ruby", "Backend"]],
  ["Laravel", "software", ["laravel"], ["PHP", "Backend"]],
  ["Backend", "software", ["backend", "back-end", "back end", "server-side", "server side"]],
  ["APIs", "software", ["api", "apis", "!REST", "restful", "=rest apis?", "openapi", "swagger", "web services"]],
  ["gRPC", "software", ["grpc", "protobuf", "protocol buffers"], ["APIs"]],
  ["Microservices", "software", ["=microservices?", "service-oriented", "!SOA"]],
  ["System design", "software", ["system design", "systems design", "distributed systems", "scalable systems", "high availability", "low latency", "fault tolerance", "software architecture", "system architecture", "scalability"]],
  ["Concurrency", "software", ["concurrency", "multithreading", "multi-threading", "asyncio", "async programming", "parallel programming"]],
  ["Message queues", "software", ["rabbitmq", "sqs", "=message queues?", "=message brokers?", "pub/sub", "pubsub", "!NATS", "activemq", "event-driven", "event driven"]],
  ["Kafka", "software", ["kafka", "kafka streams", "confluent"], ["Message queues"]],
  ["Celery", "software", ["celery"], ["Python"]],
  ["Authentication", "software", ["oauth", "oauth2", "oauth 2.0", "oidc", "openid connect", "jwt", "sso", "saml", "authentication", "authorization", "authorisation", "rbac"]],
  ["Caching", "software", ["caching", "memcached", "=caches?", "cdn"]],
  ["Redis", "software", ["redis"], ["Caching"]],
  ["PostgreSQL", "data", ["postgresql", "postgres", "psql"], ["SQL", "Databases"]],
  ["MySQL", "data", ["mysql", "mariadb"], ["SQL", "Databases"]],
  ["SQL Server", "data", ["sql server", "mssql", "ms sql"], ["SQL", "Databases"]],
  ["Oracle", "data", ["!Oracle", "oracle db", "oracle database"], ["SQL", "Databases"]],
  ["SQLite", "data", ["sqlite"], ["SQL", "Databases"]],
  ["MongoDB", "data", ["mongodb", "mongo", "mongoose"], ["NoSQL", "Databases"]],
  ["Cassandra", "data", ["cassandra", "scylladb"], ["NoSQL", "Databases"]],
  ["DynamoDB", "data", ["dynamodb"], ["NoSQL", "Databases", "AWS"]],
  ["Elasticsearch", "data", ["elasticsearch", "opensearch", "elastic search", "!ELK", "kibana", "logstash"]],
  ["Neo4j", "data", ["neo4j", "=graph databases?"], ["Databases"]],
  ["NoSQL", "data", ["nosql"]],
  ["Databases", "data", ["database design", "data modeling", "data modelling", "schema design", "=relational databases?", "rdbms", "=query optimi[sz]ation", "=databases?"]],
  ["ORMs", "software", ["sqlalchemy", "hibernate", "prisma", "entity framework", "typeorm", "sequelize", "!ORM"]],

  // Testing
  [
    "Testing",
    "software",
    [
      // Bare "testing" is software testing unless the word before it says otherwise.
      "=(?<!\\b(?:usability|user|a/b|ab|penetration|pen|concept|market|hypothesis|split|multivariate|load|performance)\\s)testing",
      "=unit tests?",
      "=integration tests?",
      "=automated tests?",
      "test automation",
      "tdd",
      "test-driven",
      "test coverage",
      "qa",
      "quality assurance",
      "=end-to-end tests?",
      "e2e",
    ],
  ],
  ["Pytest", "software", ["pytest"], ["Testing", "Python"]],
  ["Jest", "software", ["jest", "vitest", "mocha"], ["Testing", "JavaScript"]],
  ["JUnit", "software", ["junit", "testng", "mockito"], ["Testing", "Java"]],
  ["Playwright", "software", ["playwright"], ["Testing"]],
  ["Cypress", "software", ["cypress"], ["Testing"]],
  ["Selenium", "software", ["selenium", "appium"], ["Testing"]],
  ["Load testing", "software", ["load testing", "performance testing", "jmeter", "k6", "locust", "gatling"]],
  ["Postman", "software", ["postman"]],

  // Cloud and operations of software
  ["AWS", "software", ["aws", "amazon web services", "ec2", "s3", "rds", "aws lambda", "cloudwatch", "ecs", "eks", "api gateway", "cloudfront"], ["Cloud"]],
  ["Azure", "software", ["azure", "azure devops", "aks"], ["Cloud"]],
  ["GCP", "software", ["gcp", "google cloud", "google cloud platform", "gke", "cloud run", "compute engine"], ["Cloud"]],
  ["Cloud", "software", ["cloud", "cloud infrastructure", "cloud platforms", "cloud-native", "cloud native"]],
  ["Docker", "software", ["docker", "containers", "=containeri[sz]ation", "dockerfile", "docker compose", "docker-compose", "podman"]],
  ["Kubernetes", "software", ["kubernetes", "k8s", "!Helm", "helm charts", "kubectl", "openshift"]],
  ["Terraform", "software", ["terraform", "infrastructure as code", "iac", "pulumi", "cloudformation"]],
  ["Ansible", "software", ["ansible", "puppet", "saltstack", "configuration management"]],
  ["CI/CD", "software", ["ci/cd", "cicd", "continuous integration", "continuous delivery", "continuous deployment", "jenkins", "github actions", "gitlab ci", "circleci", "travis ci", "argocd", "argo cd", "=build pipelines?", "=deployment pipelines?"]],
  ["Linux", "software", ["linux", "unix", "ubuntu", "debian", "centos", "rhel", "red hat"]],
  ["Git", "software", ["git", "github", "gitlab", "bitbucket", "version control"]],
  ["Load balancing", "software", ["nginx", "haproxy", "=load balancers?", "load balancing", "reverse proxy"]],
  ["Observability", "software", ["observability", "monitoring", "prometheus", "grafana", "datadog", "new relic", "opentelemetry", "sentry", "splunk", "alerting", "tracing"]],
  ["Site reliability", "software", ["sre", "site reliability", "on-call", "incident response", "incident management", "=postmortems?", "=slos?", "reliability engineering"]],
  ["Serverless", "software", ["serverless", "cloud functions", "azure functions", "lambda functions"]],
  ["Networking", "software", ["networking", "tcp/ip", "dns", "vpc", "vpn", "=subnets?", "network protocols", "bgp", "=firewalls?"]],
  ["DevOps", "software", ["devops", "platform engineering", "infrastructure automation"]],

  // Security
  ["Security", "software", ["security", "appsec", "application security", "secure coding", "owasp", "vulnerability assessment", "vulnerability management", "=threat modell?ing", "infosec", "cybersecurity", "cyber security"]],
  ["Penetration testing", "software", ["penetration testing", "pen testing", "=pentest(?:ing)?", "ethical hacking", "burp suite", "metasploit", "red team"], ["Security"]],
  ["Access management", "software", ["!IAM", "identity and access management", "access control", "least privilege", "zero trust"], ["Security"]],
  ["Encryption", "software", ["encryption", "cryptography", "pki", "kms", "key management", "tls", "ssl"], ["Security"]],
  ["Compliance", "finance", ["compliance", "soc 2", "soc2", "iso 27001", "gdpr", "hipaa", "pci dss", "pci-dss", "pci", "regulatory"]],
  ["Security operations", "software", ["siem", "security operations", "soc analyst", "incident detection", "edr"], ["Security"]],

  // Data, analytics and machine learning
  ["Pandas", "data", ["pandas"], ["Python"]],
  ["NumPy", "data", ["numpy", "scipy"], ["Python"]],
  ["Jupyter", "data", ["jupyter"]],
  ["Data analysis", "data", ["data analysis", "data analytics", "exploratory data analysis", "!EDA", "data cleaning", "data wrangling", "business analysis"]],
  ["Analytics", "data", ["analytics", "google analytics", "ga4", "mixpanel", "amplitude", "funnel analysis", "cohort analysis"]],
  ["Dashboards", "data", ["=dashboards?", "=data visuali[sz]ation", "bi reports"]],
  ["Tableau", "data", ["tableau"], ["Dashboards"]],
  ["Power BI", "data", ["power bi", "powerbi", "!DAX"], ["Dashboards"]],
  ["Looker", "data", ["looker", "looker studio", "data studio", "metabase", "apache superset"], ["Dashboards"]],
  ["Excel", "data", ["!Excel", "ms excel", "microsoft excel", "spreadsheets", "google sheets", "vlookup", "=pivot tables?"]],
  ["Statistics", "data", ["statistics", "statistical", "=regression(?!\\s+(?:tests?|testing|suites?|bugs?))", "hypothesis testing", "probability", "bayesian", "time series", "forecasting"]],
  ["A/B testing", "data", ["a/b testing", "ab testing", "=a/b tests?", "experimentation", "split testing", "multivariate testing"]],
  ["ML", "data", ["machine learning", "!ML", "ml models", "=predictive modell?ing", "supervised learning", "unsupervised learning", "feature engineering", "scikit-learn", "sklearn", "xgboost", "lightgbm", "random forest", "gradient boosting"]],
  ["Deep learning", "data", ["deep learning", "=neural networks?", "cnn", "rnn", "lstm", "transformers"], ["ML"]],
  ["PyTorch", "data", ["pytorch"], ["Deep learning", "ML", "Python"]],
  ["TensorFlow", "data", ["tensorflow", "keras"], ["Deep learning", "ML"]],
  ["NLP", "data", ["nlp", "natural language processing", "text classification", "named entity recognition", "spacy", "nltk", "sentiment analysis"], ["ML"]],
  ["Computer vision", "data", ["computer vision", "opencv", "=yolo(?:v\\d+)?", "image segmentation", "object detection", "image classification", "ocr"], ["ML"]],
  ["LLMs", "data", ["=llms?", "=large language models?", "generative ai", "genai", "gen ai", "prompt engineering", "!RAG", "retrieval-augmented", "langchain", "llamaindex", "fine-tuning", "hugging face", "huggingface", "=vector databases?", "embeddings"]],
  ["MLOps", "data", ["mlops", "mlflow", "kubeflow", "sagemaker", "vertex ai", "model deployment", "model serving", "feature store"]],
  ["Spark", "data", ["!Spark", "pyspark", "apache spark", "spark sql", "spark streaming", "databricks"]],
  ["Airflow", "data", ["airflow", "apache airflow", "dagster", "workflow orchestration"]],
  ["dbt", "data", ["dbt"], ["SQL"]],
  ["Snowflake", "data", ["snowflake"], ["SQL", "Data warehousing"]],
  ["BigQuery", "data", ["bigquery", "big query"], ["SQL", "Data warehousing", "GCP"]],
  ["Redshift", "data", ["redshift"], ["SQL", "Data warehousing", "AWS"]],
  ["Data warehousing", "data", ["=data warehous(?:e|es|ing)", "=data lakes?", "lakehouse", "delta lake", "=dimensional modell?ing", "star schema", "=data marts?"]],
  ["ETL", "data", ["etl", "elt", "=data pipelines?", "data ingestion", "batch processing", "fivetran", "airbyte", "aws glue", "data integration"]],
  ["Stream processing", "data", ["stream processing", "streaming data", "real-time data", "flink", "kinesis"]],
  ["Hadoop", "data", ["hadoop", "hdfs", "!Hive", "apache hive", "mapreduce", "map reduce"]],
  ["Data engineering", "data", ["data engineering", "data platform", "data infrastructure"]],
  ["Data governance", "data", ["data governance", "data quality", "data lineage", "data catalog", "great expectations"]],
  ["Algorithms", "software", ["algorithms", "data structures", "dsa", "competitive programming", "leetcode"]],

  // Design and product
  ["UX design", "design", ["ux", "ux design", "user experience", "ui/ux", "ux/ui", "product design", "=product designers?", "=ux designers?", "interaction design", "experience design", "user flows", "user journeys", "information architecture"]],
  ["UI design", "design", ["ui design", "visual design", "interface design", "=ui designers?", "graphic design", "typography", "layout design"]],
  ["Design systems", "design", ["=design systems?", "=component librar(?:y|ies)", "=style guides?"]],
  ["Figma", "design", ["figma"]],
  ["Prototyping", "design", ["prototyping", "=interactive prototypes?", "wireframes", "wireframing", "=mockups?", "adobe xd", "invision"]],
  ["User research", "design", ["user research", "ux research", "usability testing", "=usability stud(?:y|ies)", "user interviews", "user testing", "contextual inquiry", "personas", "journey mapping"]],
  ["Adobe Creative Suite", "design", ["photoshop", "illustrator", "indesign", "after effects", "premiere pro", "creative suite", "lightroom"]],
  ["Motion design", "design", ["motion design", "motion graphics", "lottie"]],
  ["Product management", "product", ["product management", "=product managers?", "=product owners?", "=prds?", "product requirements", "product discovery", "product lifecycle", "=feature prioriti[sz]ation", "user stories"]],
  ["Roadmaps", "product", ["roadmap", "roadmaps", "roadmapping"]],
  ["Strategy", "product", ["business strategy", "product strategy", "go-to-market", "gtm", "strategic planning", "corporate strategy", "growth strategy", "market entry", "competitive analysis", "market research", "market sizing"]],
  ["Stakeholder management", "general", ["=stakeholders?", "stakeholder management", "cross-functional"]],
  ["Agile", "operations", ["agile", "scrum", "kanban", "sprint planning", "=sprints?", "jira"]],
  ["Project management", "operations", ["project management", "=project managers?", "pmp", "prince2", "project planning", "project delivery", "project coordination"]],
  ["Program management", "operations", ["program management", "programme management", "=program managers?", "pmo"]],

  // Business
  ["Finance", "finance", ["finance", "financial analysis", "financial reporting", "financial planning", "fp&a", "corporate finance", "budgeting", "cash flow", "p&l", "variance analysis", "financial statements"]],
  ["Financial modelling", "finance", ["=financial modell?ing", "dcf", "valuation", "lbo", "three-statement", "scenario analysis", "sensitivity analysis"], ["Finance"]],
  ["Accounting", "finance", ["accounting", "=accountants?", "bookkeeping", "accounts payable", "accounts receivable", "general ledger", "gaap", "ifrs", "ind as", "tally", "quickbooks", "month-end close"], ["Finance"]],
  ["Audit", "finance", ["=audit(?!\\s+(?:logs?|trails?|logging))", "auditing", "internal audit", "statutory audit", "internal controls", "!SOX"]],
  ["Tax", "finance", ["tax", "taxation", "gst", "!TDS", "income tax", "transfer pricing"]],
  ["Risk management", "finance", ["risk management", "risk assessment", "credit risk", "market risk", "operational risk", "underwriting", "fraud detection", "fraud prevention", "risk analysis"]],
  ["Payments", "finance", ["=payments?", "upi", "=payment gateways?", "=card networks?", "=settlements?", "=ledgers?", "payment processing", "merchant acquiring", "neft", "!IMPS", "rtgs", "=reconciliations?", "invoicing", "double-entry"]],
  ["KYC and AML", "finance", ["kyc", "aml", "anti-money laundering", "know your customer", "sanctions screening"]],
  ["Banking", "finance", ["banking", "core banking", "lending", "nbfc", "fintech"]],
  ["Consulting", "finance", ["consulting", "=consultants?", "advisory", "=client engagements?", "management consulting"]],
  ["Sales", "growth", ["sales", "lead generation", "prospecting", "cold calling", "=account executives?", "sales pipeline", "sales quota", "business development", "account management", "negotiation"]],
  ["CRM", "growth", ["crm", "salesforce", "hubspot", "zoho crm", "pipedrive"]],
  ["Marketing", "growth", ["marketing", "campaigns", "marketing automation", "brand management"]],
  ["SEO", "growth", ["seo", "!SEM", "=search engine optimi[sz]ation", "google ads", "meta ads", "facebook ads", "ppc", "paid media", "keyword research"], ["Marketing"]],
  ["Writing", "growth", ["content writing", "copywriting", "technical writing", "creative writing", "editorial", "copy editing", "content editing", "proofreading", "blogging", "journalism", "content strategy", "ux writing"]],
  ["Documentation", "general", ["documentation", "=runbooks?", "=design docs?"]],
  ["Customer support", "operations", ["customer support", "customer service", "customer success", "help desk", "zendesk", "freshdesk", "support tickets", "client servicing"]],
  ["Operations", "operations", ["business operations", "operations management", "=operations (?:manager|analyst|associate|lead|executive)s?", "process improvement", "supply chain", "logistics", "procurement", "inventory management", "vendor management", "six sigma", "=lean (?:six sigma|manufacturing|methodolog(?:y|ies)|principles)", "kaizen", "standard operating procedures", "=sops?"]],
  ["Human resources", "operations", ["recruiting", "recruitment", "talent acquisition", "hr operations", "human resources", "payroll", "employee relations", "performance management", "hrbp"]],
  ["Education", "general", ["teaching", "curriculum", "=lesson plans?", "instructional design", "tutoring", "classroom"]],

  // Working with people
  // "User research" and "market research" are their own skills above.
  ["Research", "general", ["=(?<!\\b(?:user|ux|market|equity)\\s)research", "literature review", "=publications?", "peer-reviewed"]],
  ["Communication", "general", ["communication", "communication skills", "=presentations?", "public speaking", "written communication", "verbal communication"]],
  ["Leadership", "general", ["leadership", "=team lead(?:er)?s?", "led a team", "managed a team", "people management", "mentoring", "mentored", "=mentors?", "tech lead", "=engineering managers?"]],
  ["Collaboration", "general", ["collaboration", "teamwork", "=collaborat(?:e|ed|es|ing)"]],
  ["Problem solving", "general", ["problem solving", "problem-solving", "analytical skills", "critical thinking"]],
];

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A term stands alone when the characters around it are not letters, digits, "+" or "#".
const whole = (sources: string[], flags: string) =>
  sources.length
    ? new RegExp("(?<![A-Za-z0-9+#])(?:" + sources.join("|") + ")(?![A-Za-z0-9+#])", flags)
    : null;

type Skill = {
  name: string;
  field: Field;
  shows: readonly string[];
  any: RegExp | null;
  exact: RegExp | null;
};
const skills: Skill[] = vocabulary.map(([name, field, spellings, shows = []]) => {
  const any: string[] = [];
  const exact: string[] = [];
  for (const spelling of spellings) {
    if (spelling.startsWith("!=")) exact.push(spelling.slice(2));
    else if (spelling.startsWith("!")) exact.push(escaped(spelling.slice(1)));
    else if (spelling.startsWith("=")) any.push(spelling.slice(1));
    else any.push(escaped(spelling));
  }
  return { name, field, shows, any: whole(any, "im"), exact: whole(exact, "m") };
});
const byName = new Map(skills.map((skill) => [skill.name, skill]));
const has = (skill: Skill, text: string) =>
  (skill.any?.test(text) ?? false) || (skill.exact?.test(text) ?? false);

export const skillNames: readonly string[] = skills.map((skill) => skill.name);

/** The skills `text` names, in the vocabulary's order. */
export function findSkills(text: string): string[] {
  return skills.filter((skill) => has(skill, text)).map((skill) => skill.name);
}

/** Which of the given skills `text` names. Only those names are looked for. */
export function namedSkills(text: string, names: readonly string[]): string[] {
  const wanted = new Set(names);
  return skills
    .filter((skill) => wanted.has(skill.name) && has(skill, text))
    .map((skill) => skill.name);
}

/** Whether `text` names this one skill. */
export function namesSkill(text: string, name: string): boolean {
  const skill = byName.get(name);
  return !!skill && has(skill, text);
}

/**
 * Everything a résumé shows: the skills it names and the ones those imply
 * (FastAPI shows Python, PostgreSQL shows SQL). Use this for the candidate's side of a comparison only.
 */
export function shownSkills(text: string): Set<string> {
  const shown = new Set<string>();
  const add = (name: string) => {
    if (shown.has(name)) return;
    shown.add(name);
    for (const implied of byName.get(name)?.shows ?? []) add(implied);
  };
  for (const name of findSkills(text)) add(name);
  return shown;
}

export function skillField(name: string): Field | undefined {
  return byName.get(name)?.field;
}

const everywhere = (pattern: RegExp | null) =>
  pattern ? new RegExp(pattern.source, pattern.flags + "g") : null;
const sweeps = skills.flatMap((skill) =>
  [everywhere(skill.any), everywhere(skill.exact)].filter(
    (pattern): pattern is RegExp => !!pattern,
  ),
);
/** `text` with every recognised spelling blanked out, so what is left can be searched for terms Tayo does not know. */
export function withoutSkills(text: string): string {
  let rest = text;
  for (const sweep of sweeps) rest = rest.replace(sweep, " ");
  return rest;
}

/** For the tests: every name is unique and everything a skill is said to show is itself in the list. */
export function vocabularyProblems(): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const skill of skills) {
    if (seen.has(skill.name)) problems.push("listed twice: " + skill.name);
    seen.add(skill.name);
    for (const implied of skill.shows)
      if (!byName.has(implied)) problems.push(skill.name + " shows an unknown skill: " + implied);
  }
  return problems;
}

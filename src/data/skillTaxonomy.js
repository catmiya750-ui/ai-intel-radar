export const SKILL_CATEGORIES = [
  'Languages',
  'Data & Pipelines',
  'AI & LLMs',
  'Cloud & DevOps',
  'Databases',
  'Software Engineering',
];

export const SKILL_TAXONOMY = [
  // Languages (8)
  { id: 'python', name: 'Python', category: 'Languages', aliases: ['python', 'py'] },
  { id: 'typescript', name: 'TypeScript', category: 'Languages', aliases: ['typescript', 'ts'] },
  { id: 'javascript', name: 'JavaScript', category: 'Languages', aliases: ['javascript', 'js', 'ecmascript'] },
  { id: 'sql', name: 'SQL', category: 'Languages', aliases: ['sql', 'tsql', 'pl/sql'] },
  { id: 'go', name: 'Go (Golang)', category: 'Languages', aliases: ['golang', 'go'] },
  { id: 'rust', name: 'Rust', category: 'Languages', aliases: ['rust', 'cargo'] },
  { id: 'java', name: 'Java', category: 'Languages', aliases: ['java', 'jvm'] },
  { id: 'cpp', name: 'C++', category: 'Languages', aliases: ['c++', 'cpp'] },

  // Data & Pipelines (8)
  { id: 'apache-spark', name: 'Apache Spark', category: 'Data & Pipelines', aliases: ['spark', 'pyspark', 'apache spark'] },
  { id: 'apache-kafka', name: 'Apache Kafka', category: 'Data & Pipelines', aliases: ['kafka', 'apache kafka'] },
  { id: 'airflow', name: 'Apache Airflow', category: 'Data & Pipelines', aliases: ['airflow', 'apache airflow'] },
  { id: 'dbt', name: 'dbt', category: 'Data & Pipelines', aliases: ['dbt', 'data build tool'] },
  { id: 'snowflake', name: 'Snowflake', category: 'Data & Pipelines', aliases: ['snowflake'] },
  { id: 'databricks', name: 'Databricks', category: 'Data & Pipelines', aliases: ['databricks', 'delta lake'] },
  { id: 'pandas', name: 'Pandas / Polars', category: 'Data & Pipelines', aliases: ['pandas', 'polars', 'dataframe'] },
  { id: 'etl-elt', name: 'ETL / Data Pipelines', category: 'Data & Pipelines', aliases: ['etl', 'elt', 'data pipeline', 'data engineering'] },

  // AI & LLMs (12)
  { id: 'pytorch', name: 'PyTorch', category: 'AI & LLMs', aliases: ['pytorch', 'torch'] },
  { id: 'tensorflow', name: 'TensorFlow', category: 'AI & LLMs', aliases: ['tensorflow', 'keras'] },
  { id: 'transformers', name: 'Hugging Face Transformers', category: 'AI & LLMs', aliases: ['transformers', 'hugging face', 'huggingface'] },
  { id: 'langchain', name: 'LangChain / LangGraph', category: 'AI & LLMs', aliases: ['langchain', 'langgraph'] },
  { id: 'rag', name: 'RAG Systems', category: 'AI & LLMs', aliases: ['rag', 'retrieval augmented', 'retrieval-augmented'] },
  { id: 'ai-agents', name: 'AI Agents & Tool Use', category: 'AI & LLMs', aliases: ['ai agent', 'agentic', 'multi-agent', 'tool use'] },
  { id: 'mcp', name: 'Model Context Protocol (MCP)', category: 'AI & LLMs', aliases: ['mcp', 'model context protocol'] },
  { id: 'llm-evals', name: 'LLM Evals & Benchmarks', category: 'AI & LLMs', aliases: ['evals', 'llm eval', 'benchmark', 'ragas'] },
  { id: 'fine-tuning', name: 'Fine-Tuning & RLHF', category: 'AI & LLMs', aliases: ['fine-tuning', 'fine tuning', 'lora', 'qlora', 'rlhf'] },
  { id: 'vllm', name: 'vLLM & Inference Serving', category: 'AI & LLMs', aliases: ['vllm', 'inference', 'tensorrt', 'ollama', 'triton'] },
  { id: 'prompt-engineering', name: 'Prompt Engineering', category: 'AI & LLMs', aliases: ['prompt engineering', 'structured output', 'system prompt'] },
  { id: 'scikit-learn', name: 'Scikit-Learn & Classical ML', category: 'AI & LLMs', aliases: ['scikit-learn', 'sklearn', 'xgboost', 'lightgbm', 'machine learning'] },

  // Cloud & DevOps (8)
  { id: 'aws', name: 'AWS', category: 'Cloud & DevOps', aliases: ['aws', 'amazon web services', 's3', 'ec2', 'lambda'] },
  { id: 'gcp', name: 'Google Cloud (GCP)', category: 'Cloud & DevOps', aliases: ['gcp', 'google cloud', 'bigquery', 'vertex ai'] },
  { id: 'azure', name: 'Microsoft Azure', category: 'Cloud & DevOps', aliases: ['azure', 'microsoft azure'] },
  { id: 'docker', name: 'Docker', category: 'Cloud & DevOps', aliases: ['docker', 'container', 'containers'] },
  { id: 'kubernetes', name: 'Kubernetes', category: 'Cloud & DevOps', aliases: ['kubernetes', 'k8s', 'helm'] },
  { id: 'terraform', name: 'Terraform (IaC)', category: 'Cloud & DevOps', aliases: ['terraform', 'iac', 'infrastructure as code'] },
  { id: 'cicd', name: 'CI/CD & GitHub Actions', category: 'Cloud & DevOps', aliases: ['ci/cd', 'cicd', 'github actions', 'jenkins'] },
  { id: 'cloudflare-workers', name: 'Cloudflare Workers / Edge', category: 'Cloud & DevOps', aliases: ['cloudflare', 'cloudflare workers', 'edge computing'] },

  // Databases (6)
  { id: 'postgresql', name: 'PostgreSQL', category: 'Databases', aliases: ['postgresql', 'postgres'] },
  { id: 'redis', name: 'Redis', category: 'Databases', aliases: ['redis'] },
  { id: 'mongodb', name: 'MongoDB', category: 'Databases', aliases: ['mongodb', 'mongo'] },
  { id: 'vector-db', name: 'Vector Databases', category: 'Databases', aliases: ['pgvector', 'pinecone', 'qdrant', 'weaviate', 'chromadb', 'milvus', 'vector database'] },
  { id: 'clickhouse', name: 'ClickHouse / DuckDB', category: 'Databases', aliases: ['clickhouse', 'duckdb'] },
  { id: 'elasticsearch', name: 'Elasticsearch / OpenSearch', category: 'Databases', aliases: ['elasticsearch', 'opensearch'] },

  // Software Engineering (6)
  { id: 'react', name: 'React & Next.js', category: 'Software Engineering', aliases: ['react', 'reactjs', 'next.js', 'nextjs'] },
  { id: 'nodejs', name: 'Node.js', category: 'Software Engineering', aliases: ['node.js', 'nodejs', 'express'] },
  { id: 'fastapi', name: 'FastAPI / REST APIs', category: 'Software Engineering', aliases: ['fastapi', 'rest api', 'graphql'] },
  { id: 'system-design', name: 'System Design', category: 'Software Engineering', aliases: ['system design', 'distributed systems', 'microservices'] },
  { id: 'testing', name: 'Automated Testing', category: 'Software Engineering', aliases: ['vitest', 'jest', 'pytest', 'playwright', 'unit testing'] },
  { id: 'git', name: 'Git & Code Review', category: 'Software Engineering', aliases: ['git', 'github', 'gitlab'] },
];

export function matchSkillsFromText(rawText = '') {
  const text = ` ${String(rawText).toLowerCase()} `;
  const matched = [];
  for (const skill of SKILL_TAXONOMY) {
    const hit = skill.aliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      return re.test(text);
    });
    if (hit) matched.push(skill);
  }
  return matched;
}

export interface PredefinedRoadmapNode {
  title: string;
  description: string;
  resources: string;
}

export interface PredefinedRoadmap {
  id: string;
  title: string;
  description: string;
  category: string;
  isStatic: boolean;
  nodes: PredefinedRoadmapNode[];
}

export const ROADMAP_SH_TEMPLATES: PredefinedRoadmap[] = [
  {
    id: "tpl-frontend-dev",
    title: "Frontend Developer (roadmap.sh)",
    description: "Step by step guide to becoming a modern frontend developer in 2026.",
    category: "Software Engineering",
    isStatic: true,
    nodes: [
      {
        title: "HTML & Semantic Markup",
        description: "Master document structure, semantic tags, forms, validation, accessibility (a11y), and SEO basics.",
        resources: "- [MDN Web Docs HTML](https://developer.mozilla.org/en-US/docs/Web/HTML)\n- [W3C Accessibility Standards](https://www.w3.org/WAI/standards-guidelines/)"
      },
      {
        title: "CSS Foundations & Layouts",
        description: "Learn CSS Selectors, Box Model, Flexbox, Grid, Custom Properties (Variables), and Responsive Design.",
        resources: "- [CSS-Tricks Flexbox Guide](https://css-tricks.com/snippets/css/a-guide-to-flexbox/)\n- [CSS Grid Garden](https://cssgridgarden.com/)"
      },
      {
        title: "JavaScript ES6+ Essentials",
        description: "Dom manipulation, Event Loop, Promises, Async/Await, Fetch API, ES Modules, and Array methods.",
        resources: "- [JavaScript.info](https://javascript.info/)\n- [You Don't Know JS](https://github.com/getify/You-Dont-Know-JS)"
      },
      {
        title: "Version Control (Git & GitHub)",
        description: "Branching, merging, pull requests, resolving conflicts, and GitHub Actions CI workflow.",
        resources: "- [Git Documentation](https://git-scm.com/doc)\n- [GitHub Skills](https://skills.github.com/)"
      },
      {
        title: "React & Modern Component Systems",
        description: "JSX, Virtual DOM, Components, Props, State, useEffect, Custom Hooks, and React 19 features.",
        resources: "- [React Official Docs](https://react.dev/)\n- [Beta React Hooks](https://react.dev/reference/react)"
      },
      {
        title: "TypeScript Integration",
        description: "Static typing, Interfaces, Generics, Type Aliases, and integrating TypeScript with React components.",
        resources: "- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)"
      },
      {
        title: "State Management & API Querying",
        description: "Zustand, Redux Toolkit, and TanStack React Query for async state fetching and caching.",
        resources: "- [TanStack Query Docs](https://tanstack.com/query/latest)\n- [Zustand Guide](https://zustand-demo.pmnd.rs/)"
      },
      {
        title: "Build Tools & Testing",
        description: "Vite, ESBuild, Vitest, React Testing Library, and Web Performance Core Web Vitals optimization.",
        resources: "- [Vite Guide](https://vite.dev/)\n- [Testing Library](https://testing-library.com/)"
      }
    ]
  },
  {
    id: "tpl-backend-java",
    title: "Backend Developer — Java & Spring Boot (roadmap.sh)",
    description: "Comprehensive pathway for building high-performance scalable enterprise backends.",
    category: "Software Engineering",
    isStatic: true,
    nodes: [
      {
        title: "Java Core & OOP Deep Dive",
        description: "Memory model, JVM architecture, Interfaces, Generics, Lambdas, Streams, and Concurrency.",
        resources: "- [Java Developer Portal](https://dev.java/)\n- [Oracle Java Documentation](https://docs.oracle.com/en/java/)"
      },
      {
        title: "Relational Databases & SQL",
        description: "PostgreSQL, schema design, normalization, indexing, execution plans, ACID transactions, and locking.",
        resources: "- [PostgreSQL Tutorial](https://www.postgresqltutorial.com/)\n- [Use The Index, Luke](https://use-the-index-luke.com/)"
      },
      {
        title: "Spring Boot & RESTful APIs",
        description: "Dependency Injection (IoC), Spring MVC Controllers, DTO validation, and JPA/Hibernate ORM.",
        resources: "- [Spring Initializr & Guides](https://spring.io/guides)\n- [Baeldung Spring Boot Tutorials](https://www.baeldung.com/)"
      },
      {
        title: "Security & Authentication",
        description: "Spring Security 6, JWT Token rotation, OAuth2 Client, Password Hashing (BCrypt), and CORS filters.",
        resources: "- [Spring Security Documentation](https://spring.io/projects/spring-security)"
      },
      {
        title: "Caching & Distributed Data",
        description: "Redis caching strategies, pub/sub messaging, session stores, and cache invalidation patterns.",
        resources: "- [Redis University](https://university.redis.io/)"
      },
      {
        title: "Containerization & Cloud Deployment",
        description: "Docker multi-stage builds, Docker Compose configurations, Flyway migrations, and AWS/VPS deployment.",
        resources: "- [Docker Docs](https://docs.docker.com/)\n- [Flyway Database Migration](https://flywaydb.org/)"
      }
    ]
  },
  {
    id: "tpl-devops-eng",
    title: "DevOps Engineer (roadmap.sh)",
    description: "Learn infrastructure automation, CI/CD pipelines, container orchestration, and cloud architecture.",
    category: "Infrastructure",
    isStatic: true,
    nodes: [
      {
        title: "Linux System Administration & Shell Scripting",
        description: "Bash scripting, systemd, process management, networking protocols (SSH, DNS, HTTP/S), and file permissions.",
        resources: "- [Linux Journey](https://linuxjourney.com/)\n- [Bash Hackers Wiki](https://wiki.bash-hackers.org/)"
      },
      {
        title: "Networking & Security Essentials",
        description: "IP routing, CIDR, Subnets, Firewalls (ufw/iptables), TLS/SSL certificates, and reverse proxies (Nginx/Envoy).",
        resources: "- [Cloudflare Learning Center](https://www.cloudflare.com/learning/)"
      },
      {
        title: "Containers (Docker) & Registry",
        description: "Container runtime, cgroups, network isolation, volume persistence, and private image registries.",
        resources: "- [Docker Deep Dive](https://docs.docker.com/get-started/)"
      },
      {
        title: "Continuous Integration & Delivery (CI/CD)",
        description: "GitHub Actions workflows, build pipelines, automated testing gates, and release tagging.",
        resources: "- [GitHub Actions Docs](https://docs.github.com/en/actions)"
      },
      {
        title: "Infrastructure as Code (Terraform)",
        description: "Declarative infrastructure, providers, modules, state management, and cloud resource provisioning.",
        resources: "- [HashiCorp Terraform Tutorials](https://developer.hashicorp.com/terraform/tutorials)"
      },
      {
        title: "Kubernetes & Monitoring",
        description: "Pods, Deployments, Services, Ingress Controllers, Helm charts, Prometheus, and Grafana dashboards.",
        resources: "- [Kubernetes Documentation](https://kubernetes.io/docs/home/)"
      }
    ]
  },
  {
    id: "tpl-computer-science",
    title: "Computer Science & Data Structures (roadmap.sh)",
    description: "Foundational computer science principles, algorithms, and computational complexity.",
    category: "Computer Science",
    isStatic: true,
    nodes: [
      {
        title: "Mathematics & Discrete Logic",
        description: "Boolean algebra, set theory, combinatorics, proof techniques, and graph theory basics.",
        resources: "- [MIT Mathematics for Computer Science](https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/)"
      },
      {
        title: "Fundamental Data Structures",
        description: "Arrays, Linked Lists, Stacks, Queues, Hash Tables, Binary Trees, and Heaps.",
        resources: "- [VisuAlgo Visualizations](https://visualgo.net/en)"
      },
      {
        title: "Algorithmic Analysis & Sorting",
        description: "Big O notation, QuickSort, MergeSort, Binary Search, and Recursion trees.",
        resources: "- [Khan Academy Algorithms](https://www.khanacademy.org/computing/computer-science/algorithms)"
      },
      {
        title: "Advanced Graphs & Dynamic Programming",
        description: "Dijkstra, BFS/DFS, Topological Sort, Memoization, and Knapsack problem solving.",
        resources: "- [NeetCode Algorithms Guide](https://neetcode.io/)"
      },
      {
        title: "Computer Architecture & OS Principles",
        description: "CPU instructions, registers, cache hierarchy, memory management, threads, and process scheduling.",
        resources: "- [Nand2Tetris Course](https://www.nand2tetris.org/)"
      }
    ]
  },
  {
    id: "tpl-ai-data-science",
    title: "AI & Data Science (roadmap.sh)",
    description: "Pathway to machine learning, neural networks, data analysis, and modern AI engineering.",
    category: "Artificial Intelligence",
    isStatic: true,
    nodes: [
      {
        title: "Python Data Stack Foundations",
        description: "NumPy vectorization, Pandas DataFrames, Matplotlib & Seaborn visualization.",
        resources: "- [Python Data Science Handbook](https://jakevdp.github.io/PythonDataScienceHandbook/)"
      },
      {
        title: "Linear Algebra & Probability",
        description: "Matrix operations, eigenvalues, probability distributions, Bayes theorem, and statistical inference.",
        resources: "- [3Blue1Brown Essence of Linear Algebra](https://www.3blue1brown.com/topics/linear-algebra)"
      },
      {
        title: "Classical Machine Learning",
        description: "Linear/Logistic Regression, Decision Trees, Random Forests, SVMs, and Scikit-Learn pipelines.",
        resources: "- [Scikit-Learn Tutorials](https://scikit-learn.org/stable/tutorial/index.html)"
      },
      {
        title: "Deep Learning & Neural Networks",
        description: "Perceptrons, Backpropagation, Convolutional Networks (CNNs), Transformers, PyTorch / PyTorch Lightning.",
        resources: "- [DeepLearning.AI Courses](https://www.deeplearning.ai/)"
      },
      {
        title: "LLM & Generative AI Engineering",
        description: "Embeddings, Vector Databases (Pinecone/ChromaDB), RAG architecture, and fine-tuning open models.",
        resources: "- [Hugging Face Course](https://huggingface.co/learn/nlp-course/chapter1/1)"
      }
    ]
  },
  {
    id: "tpl-product-manager",
    title: "Product Manager (roadmap.sh)",
    description: "Learn product strategy, user research, roadmap planning, metrics tracking, and cross-functional execution.",
    category: "Management",
    isStatic: true,
    nodes: [
      {
        title: "Product Discovery & Market Research",
        description: "Conducting user interviews, defining target personas, competitor analysis, and opportunity trees.",
        resources: "- [Continuous Discovery Habits (Teresa Torres)](https://www.producttalk.org/)"
      },
      {
        title: "Product Strategy & OKRs",
        description: "Formulating product vision, value propositions, key metrics (Retention, Churn, LTV), and setting quarterly OKRs.",
        resources: "- [Inspired: How to Create Tech Products (Marty Cagan)](https://svpg.com/)"
      },
      {
        title: "Agile Planning & Execution",
        description: "Writing user stories, acceptance criteria, backlog prioritization (RICE, Eisenhower), and sprint ceremonies.",
        resources: "- [Atlassian Agile Guide](https://www.atlassian.com/agile)"
      },
      {
        title: "Product Analytics & Growth Experiments",
        description: "Cohort analysis, funnel tracking, A/B testing, and utilizing analytics tools like Mixpanel and Amplitude.",
        resources: "- [Reforge Growth & Product Guides](https://www.reforge.com/)"
      }
    ]
  }
];

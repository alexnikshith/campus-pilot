"""
Idempotent expanded quiz topics & questions bank.
Adds 6 new placement & CS quiz topics (30 MCQs + 6 assessments) safely without duplicating rows.
"""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.assessment import Assessment, AssessmentQuestion, Question

EXPANDED_TOPIC_ASSESSMENTS: List[Dict] = [
    {
        "title": "System Design Fundamentals Quiz",
        "description": "Test scalability concepts: load balancing, caching, sharding, CAP theorem, and message queues.",
        "duration_minutes": 12,
        "passing_percentage": Decimal("60.0"),
        "subject": "System Design",
        "questions": [
            {
                "topic": "CAP Theorem",
                "difficulty": "medium",
                "question_text": "According to the CAP theorem, during a network partition a distributed data store must choose between:",
                "options": [{"id": "A", "text": "Consistency and Latency"}, {"id": "B", "text": "Consistency and Availability"}, {"id": "C", "text": "Durability and Atomicity"}, {"id": "D", "text": "Availability and Sharding"}],
                "correct_option": "B",
                "explanation": "Under a network partition (P), a system can guarantee either Consistency (CP) or Availability (AP), not both simultaneously.",
            },
            {
                "topic": "Caching",
                "difficulty": "easy",
                "question_text": "Which caching strategy checks the cache first, queries the database on a miss, and populates the cache before returning?",
                "options": [{"id": "A", "text": "Write-Through"}, {"id": "B", "text": "Cache-Aside (Lazy Loading)"}, {"id": "C", "text": "Write-Behind"}, {"id": "D", "text": "Read-Only Mirror"}],
                "correct_option": "B",
                "explanation": "In Cache-Aside, the application reads from cache first and populates it from the DB on cache misses.",
            },
            {
                "topic": "Load Balancing",
                "difficulty": "medium",
                "question_text": "Why is Consistent Hashing preferred over simple modulo hashing (`hash(key) % N`) in distributed caches?",
                "options": [{"id": "A", "text": "It removes the need for replication"}, {"id": "B", "text": "It minimizes key remapping when servers are added or removed"}, {"id": "C", "text": "It guarantees zero collisions"}, {"id": "D", "text": "It encrypts keys automatically"}],
                "correct_option": "B",
                "explanation": "Consistent hashing remaps only roughly K/N keys when a node joins or leaves instead of nearly all keys.",
            },
            {
                "topic": "Database Scaling",
                "difficulty": "medium",
                "question_text": "Splitting a very large table's rows across multiple independent database servers by a shard key is called:",
                "options": [{"id": "A", "text": "Vertical Partitioning"}, {"id": "B", "text": "Horizontal Sharding"}, {"id": "C", "text": "Normalization"}, {"id": "D", "text": "Indexing"}],
                "correct_option": "B",
                "explanation": "Horizontal sharding distributes rows across multiple database instances to scale write throughput and storage.",
            },
            {
                "topic": "Asynchronous Systems",
                "difficulty": "easy",
                "question_text": "Which component best decouples producers and consumers to absorb sudden traffic spikes without dropping requests?",
                "options": [{"id": "A", "text": "Message Queue"}, {"id": "B", "text": "DNS Resolver"}, {"id": "C", "text": "Static CDN"}, {"id": "D", "text": "ARP Table"}],
                "correct_option": "A",
                "explanation": "Message queues (e.g., Kafka, SQS, RabbitMQ) buffer asynchronous jobs and let consumers process at a sustainable rate.",
            },
        ],
    },
    {
        "title": "SQL & Database Queries Mastery",
        "description": "Sharpen joins, aggregations, window functions, indexing, and query execution order.",
        "duration_minutes": 12,
        "passing_percentage": Decimal("60.0"),
        "subject": "SQL & Databases",
        "questions": [
            {
                "topic": "Query Execution Order",
                "difficulty": "medium",
                "question_text": "In standard SQL logical query processing, which clause is evaluated BEFORE `SELECT`?",
                "options": [{"id": "A", "text": "ORDER BY"}, {"id": "B", "text": "HAVING"}, {"id": "C", "text": "LIMIT"}, {"id": "D", "text": "OFFSET"}],
                "correct_option": "B",
                "explanation": "Logical order is FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.",
            },
            {
                "topic": "Joins",
                "difficulty": "easy",
                "question_text": "Which SQL join returns all rows from the left table and matched rows from the right table (NULL when unmatched)?",
                "options": [{"id": "A", "text": "INNER JOIN"}, {"id": "B", "text": "LEFT OUTER JOIN"}, {"id": "C", "text": "RIGHT OUTER JOIN"}, {"id": "D", "text": "CROSS JOIN"}],
                "correct_option": "B",
                "explanation": "LEFT JOIN keeps every row from the left table and fills unmatched right columns with NULL.",
            },
            {
                "topic": "Window Functions",
                "difficulty": "hard",
                "question_text": "What is the key difference between `RANK()` and `DENSE_RANK()` when two rows tie for 1st place?",
                "options": [{"id": "A", "text": "RANK() assigns 1, 1, 3 while DENSE_RANK() assigns 1, 1, 2"}, {"id": "B", "text": "RANK() ignores ties"}, {"id": "C", "text": "DENSE_RANK() skips numbers"}, {"id": "D", "text": "There is no difference"}],
                "correct_option": "A",
                "explanation": "RANK() leaves gaps after ties; DENSE_RANK() assigns consecutive integers without gaps.",
            },
            {
                "topic": "Filtering",
                "difficulty": "easy",
                "question_text": "Which clause is used to filter grouped results produced by `GROUP BY`?",
                "options": [{"id": "A", "text": "WHERE"}, {"id": "B", "text": "HAVING"}, {"id": "C", "text": "DISTINCT"}, {"id": "D", "text": "PARTITION BY"}],
                "correct_option": "B",
                "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups.",
            },
            {
                "topic": "Indexing",
                "difficulty": "medium",
                "question_text": "Which data structure underlies most default relational database indexes supporting range queries efficiently?",
                "options": [{"id": "A", "text": "Hash Table"}, {"id": "B", "text": "B+ Tree"}, {"id": "C", "text": "Stack"}, {"id": "D", "text": "Bloom Filter"}],
                "correct_option": "B",
                "explanation": "B+ Trees keep sorted keys with linked leaf nodes, making both point and range lookups fast.",
            },
        ],
    },
    {
        "title": "OOP & Design Patterns Quiz",
        "description": "Core object-oriented principles, SOLID design, and classic Gang of Four patterns.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "OOP & Design Patterns",
        "questions": [
            {
                "topic": "SOLID Principles",
                "difficulty": "medium",
                "question_text": "Which SOLID principle states that classes should be open for extension but closed for modification?",
                "options": [{"id": "A", "text": "Single Responsibility Principle"}, {"id": "B", "text": "Open/Closed Principle"}, {"id": "C", "text": "Liskov Substitution Principle"}, {"id": "D", "text": "Interface Segregation Principle"}],
                "correct_option": "B",
                "explanation": "The Open/Closed Principle encourages extending behavior via abstractions rather than modifying stable code.",
            },
            {
                "topic": "Design Patterns",
                "difficulty": "easy",
                "question_text": "Which creational design pattern ensures a class has only one instance and provides a global access point to it?",
                "options": [{"id": "A", "text": "Factory Method"}, {"id": "B", "text": "Singleton"}, {"id": "C", "text": "Observer"}, {"id": "D", "text": "Adapter"}],
                "correct_option": "B",
                "explanation": "Singleton restricts instantiation of a class to a single shared instance.",
            },
            {
                "topic": "Polymorphism",
                "difficulty": "easy",
                "question_text": "Method overriding in subclasses resolved at runtime is known as:",
                "options": [{"id": "A", "text": "Compile-time polymorphism"}, {"id": "B", "text": "Dynamic (runtime) polymorphism"}, {"id": "C", "text": "Encapsulation"}, {"id": "D", "text": "Operator overloading"}],
                "correct_option": "B",
                "explanation": "Runtime polymorphism dispatches overridden method calls based on the actual object type.",
            },
            {
                "topic": "Behavioral Patterns",
                "difficulty": "medium",
                "question_text": "Which pattern allows multiple dependents to be notified automatically when a subject's state changes?",
                "options": [{"id": "A", "text": "Observer"}, {"id": "B", "text": "Decorator"}, {"id": "C", "text": "Builder"}, {"id": "D", "text": "Facade"}],
                "correct_option": "A",
                "explanation": "Observer establishes a one-to-many publish/subscribe dependency between objects.",
            },
            {
                "topic": "Composition",
                "difficulty": "medium",
                "question_text": "Why do software engineers generally prefer 'composition over inheritance'?",
                "options": [{"id": "A", "text": "Inheritance is slower at CPU level"}, {"id": "B", "text": "Composition keeps coupling lower and behavior more flexible at runtime"}, {"id": "C", "text": "Composition prevents unit testing"}, {"id": "D", "text": "Inheritance cannot use constructors"}],
                "correct_option": "B",
                "explanation": "Composition avoids rigid class hierarchies and lets you swap behaviors cleanly.",
            },
        ],
    },
    {
        "title": "Cloud & DevOps Basics Quiz",
        "description": "Docker, Kubernetes, CI/CD pipelines, and cloud-native architecture fundamentals.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Cloud & DevOps",
        "questions": [
            {
                "topic": "Containers",
                "difficulty": "easy",
                "question_text": "How does a Docker container differ primarily from a traditional Virtual Machine?",
                "options": [{"id": "A", "text": "Containers share the host OS kernel and are much lighter"}, {"id": "B", "text": "Containers require a separate hypervisor per process"}, {"id": "C", "text": "Containers only run on Windows"}, {"id": "D", "text": "VMs cannot run Linux"}],
                "correct_option": "A",
                "explanation": "Containers isolate processes via namespaces/cgroups while sharing the host kernel.",
            },
            {
                "topic": "CI/CD",
                "difficulty": "easy",
                "question_text": "What is the main goal of Continuous Integration (CI)?",
                "options": [{"id": "A", "text": "Manually copy code to production once a quarter"}, {"id": "B", "text": "Automatically build and test code changes frequently on merge"}, {"id": "C", "text": "Disable version control"}, {"id": "D", "text": "Replace databases with static files"}],
                "correct_option": "B",
                "explanation": "CI catches integration bugs early via automated builds and test suites on every push/PR.",
            },
            {
                "topic": "Kubernetes",
                "difficulty": "medium",
                "question_text": "What is the smallest deployable computing unit in Kubernetes?",
                "options": [{"id": "A", "text": "Cluster"}, {"id": "B", "text": "Node"}, {"id": "C", "text": "Pod"}, {"id": "D", "text": "Ingress"}],
                "correct_option": "C",
                "explanation": "A Pod wraps one or more tightly coupled containers sharing network and storage.",
            },
            {
                "topic": "Cloud Services",
                "difficulty": "easy",
                "question_text": "Serverless functions (like AWS Lambda or Vercel Functions) scale primarily by:",
                "options": [{"id": "A", "text": "Running a fixed VM 24/7"}, {"id": "B", "text": "Spinning up instances automatically on demand per request"}, {"id": "C", "text": "Buying physical racks"}, {"id": "D", "text": "Manual SSH restarts"}],
                "correct_option": "B",
                "explanation": "Serverless runtimes scale automatically from zero to match incoming request volume.",
            },
            {
                "topic": "Infrastructure",
                "difficulty": "medium",
                "question_text": "Managing servers and cloud resources via version-controlled config files (e.g., Terraform) is called:",
                "options": [{"id": "A", "text": "Blue-Green Clicking"}, {"id": "B", "text": "Infrastructure as Code (IaC)"}, {"id": "C", "text": "Monolithic Scaling"}, {"id": "D", "text": "DNS Hijacking"}],
                "correct_option": "B",
                "explanation": "IaC makes infrastructure reproducible, auditable, and easy to roll back.",
            },
        ],
    },
    {
        "title": "Web Development & REST APIs Quiz",
        "description": "HTTP methods, status codes, CORS, JWT authentication, and modern frontend basics.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Web & REST APIs",
        "questions": [
            {
                "topic": "HTTP Methods",
                "difficulty": "easy",
                "question_text": "Which HTTP method is designed to be idempotent for replacing an existing resource at a known URI?",
                "options": [{"id": "A", "text": "POST"}, {"id": "B", "text": "PUT"}, {"id": "C", "text": "CONNECT"}, {"id": "D", "text": "TRACE"}],
                "correct_option": "B",
                "explanation": "PUT replaces the target resource and repeating the same PUT request leaves the same final state.",
            },
            {
                "topic": "HTTP Status Codes",
                "difficulty": "easy",
                "question_text": "Which HTTP status code means the request succeeded authentication but the user lacks permission?",
                "options": [{"id": "A", "text": "401 Unauthorized"}, {"id": "B", "text": "403 Forbidden"}, {"id": "C", "text": "404 Not Found"}, {"id": "D", "text": "409 Conflict"}],
                "correct_option": "B",
                "explanation": "401 indicates missing/invalid authentication; 403 indicates authenticated but unauthorized access.",
            },
            {
                "topic": "Browser Security",
                "difficulty": "medium",
                "question_text": "What does CORS (Cross-Origin Resource Sharing) control?",
                "options": [{"id": "A", "text": "Database indexing speed"}, {"id": "B", "text": "Which external origins a browser allows to read API responses"}, {"id": "C", "text": "Password hashing algorithm"}, {"id": "D", "text": "TLS certificate expiry"}],
                "correct_option": "B",
                "explanation": "CORS uses HTTP headers to tell browsers whether cross-origin frontend scripts may access a response.",
            },
            {
                "topic": "JWT",
                "difficulty": "medium",
                "question_text": "What are the three Base64URL-encoded parts of a standard JWT?",
                "options": [{"id": "A", "text": "Key, Salt, Hash"}, {"id": "B", "text": "Header, Payload, Signature"}, {"id": "C", "text": "User, Role, Password"}, {"id": "D", "text": "Scheme, Host, Path"}],
                "correct_option": "B",
                "explanation": "A JWT is formatted as `header.payload.signature`.",
            },
            {
                "topic": "React",
                "difficulty": "easy",
                "question_text": "Why should list items in React carry a stable unique `key` prop?",
                "options": [{"id": "A", "text": "To encrypt DOM elements"}, {"id": "B", "text": "To help React reconcile which items changed, added, or removed"}, {"id": "C", "text": "To enable CSS grid"}, {"id": "D", "text": "To replace useState"}],
                "correct_option": "B",
                "explanation": "Stable keys allow accurate virtual DOM diffing without unnecessary remounts or stale state.",
            },
        ],
    },
    {
        "title": "Cybersecurity Basics Quiz",
        "description": "OWASP essentials: SQL injection, XSS, CSRF, password hashing, and TLS fundamentals.",
        "duration_minutes": 10,
        "passing_percentage": Decimal("60.0"),
        "subject": "Cybersecurity",
        "questions": [
            {
                "topic": "SQL Injection",
                "difficulty": "easy",
                "question_text": "What is the single most effective defense against SQL Injection attacks?",
                "options": [{"id": "A", "text": "Parameterized queries / prepared statements"}, {"id": "B", "text": "Hiding SQL tables with CSS"}, {"id": "C", "text": "Base64 encoding passwords"}, {"id": "D", "text": "Using HTTP instead of HTTPS"}],
                "correct_option": "A",
                "explanation": "Parameterized queries separate SQL code from user input data so input cannot alter query syntax.",
            },
            {
                "topic": "Password Security",
                "difficulty": "easy",
                "question_text": "Why should user passwords be stored using Argon2id/bcrypt instead of plain SHA-256?",
                "options": [{"id": "A", "text": "SHA-256 is too slow"}, {"id": "B", "text": "Argon2id/bcrypt are intentionally slow and salted to resist brute-force attacks"}, {"id": "C", "text": "Argon2id allows decrypting passwords"}, {"id": "D", "text": "SHA-256 cannot hash letters"}],
                "correct_option": "B",
                "explanation": "Password KDFs include per-user salt and tunable work factors making GPU cracking impractical.",
            },
            {
                "topic": "XSS",
                "difficulty": "medium",
                "question_text": "Which vulnerability occurs when an attacker injects malicious JavaScript that executes in victims' browsers?",
                "options": [{"id": "A", "text": "Cross-Site Scripting (XSS)"}, {"id": "B", "text": "Buffer Overrun"}, {"id": "C", "text": "ARP Spoofing"}, {"id": "D", "text": "DNS Amplification"}],
                "correct_option": "A",
                "explanation": "XSS runs attacker-controlled scripts in a trusted site's browser origin unless output is properly escaped.",
            },
            {
                "topic": "Transport Security",
                "difficulty": "easy",
                "question_text": "What primary security guarantees does HTTPS (TLS) provide?",
                "options": [{"id": "A", "text": "Encryption, integrity, and server authentication"}, {"id": "B", "text": "Automatic SQL backups"}, {"id": "C", "text": "DDoS immunity"}, {"id": "D", "text": "Zero bugs in code"}],
                "correct_option": "A",
                "explanation": "TLS encrypts traffic in transit, prevents tampering, and authenticates the server via certificates.",
            },
            {
                "topic": "Least Privilege",
                "difficulty": "medium",
                "question_text": "The Principle of Least Privilege recommends that a user or service should:",
                "options": [{"id": "A", "text": "Always run as root/admin"}, {"id": "B", "text": "Have only the minimum permissions necessary to perform its task"}, {"id": "C", "text": "Share one global password"}, {"id": "D", "text": "Disable audit logging"}],
                "correct_option": "B",
                "explanation": "Minimizing permissions limits blast radius if an account or service is compromised.",
            },
        ],
    },
    {
        "title": "Quantitative Aptitude & Logical Reasoning",
        "description": "High-yield campus placement drills covering percentages, probability, time & work, and speed-distance.",
        "duration_minutes": 15,
        "passing_percentage": Decimal("60.0"),
        "subject": "Aptitude",
        "questions": [
            {
                "topic": "Time & Work",
                "difficulty": "easy",
                "question_text": "A can complete a job in 12 days and B can complete it in 18 days. Working together, in how many days will they finish it?",
                "options": [{"id": "A", "text": "6.5 days"}, {"id": "B", "text": "7.2 days"}, {"id": "C", "text": "8 days"}, {"id": "D", "text": "9 days"}],
                "correct_option": "B",
                "explanation": "Combined rate = 1/12 + 1/18 = 5/36 per day, so time = 36/5 = 7.2 days.",
            },
            {
                "topic": "Percentages",
                "difficulty": "easy",
                "question_text": "A price is increased by 20% and then decreased by 20%. What is the net percentage change?",
                "options": [{"id": "A", "text": "0% (no change)"}, {"id": "B", "text": "4% decrease"}, {"id": "C", "text": "4% increase"}, {"id": "D", "text": "2% decrease"}],
                "correct_option": "B",
                "explanation": "100 -> 120 -> 96, which is a net 4% decrease.",
            },
            {
                "topic": "Probability",
                "difficulty": "medium",
                "question_text": "Two fair six-sided dice are rolled. What is the probability that the sum is 7?",
                "options": [{"id": "A", "text": "1/6"}, {"id": "B", "text": "1/9"}, {"id": "C", "text": "5/36"}, {"id": "D", "text": "1/12"}],
                "correct_option": "A",
                "explanation": "There are 6 favorable pairs ((1,6),(2,5),(3,4),(4,3),(5,2),(6,1)) out of 36 outcomes = 6/36 = 1/6.",
            },
            {
                "topic": "Speed & Distance",
                "difficulty": "medium",
                "question_text": "A train 150 m long passes a pole in 15 seconds. What is its speed in km/h?",
                "options": [{"id": "A", "text": "30 km/h"}, {"id": "B", "text": "36 km/h"}, {"id": "C", "text": "42 km/h"}, {"id": "D", "text": "54 km/h"}],
                "correct_option": "B",
                "explanation": "Speed = 150/15 = 10 m/s. Converting to km/h: 10 * 18/5 = 36 km/h.",
            },
            {
                "topic": "Permutations",
                "difficulty": "medium",
                "question_text": "In how many distinct ways can the letters of the word 'CODE' be arranged?",
                "options": [{"id": "A", "text": "12"}, {"id": "B", "text": "16"}, {"id": "C", "text": "24"}, {"id": "D", "text": "32"}],
                "correct_option": "C",
                "explanation": "All 4 letters are distinct, so arrangements = 4! = 24.",
            },
        ],
    },
    {
        "title": "ECE & Embedded Systems Fundamentals",
        "description": "Core Electronics & Communication drill: UART/SPI/I2C protocols, Verilog RTL, sampling, and op-amps.",
        "duration_minutes": 15,
        "passing_percentage": Decimal("60.0"),
        "subject": "ECE & Embedded",
        "questions": [
            {
                "topic": "Communication Protocols",
                "difficulty": "easy",
                "question_text": "Which serial communication protocol uses only TWO bidirectional wires (SDA and SCL) with device addressing?",
                "options": [{"id": "A", "text": "SPI"}, {"id": "B", "text": "I2C"}, {"id": "C", "text": "UART"}, {"id": "D", "text": "RS-232"}],
                "correct_option": "B",
                "explanation": "I2C uses Serial Data (SDA) and Serial Clock (SCL) lines to connect multiple addressed devices.",
            },
            {
                "topic": "Signal Processing",
                "difficulty": "medium",
                "question_text": "According to the Nyquist-Shannon sampling theorem, to avoid aliasing a bandlimited signal of max frequency f_m must be sampled at least at:",
                "options": [{"id": "A", "text": "f_m / 2"}, {"id": "B", "text": "f_m"}, {"id": "C", "text": "2 * f_m"}, {"id": "D", "text": "4 * f_m"}],
                "correct_option": "C",
                "explanation": "The minimum sampling rate (Nyquist rate) is twice the highest frequency component (2 * f_m).",
            },
            {
                "topic": "VLSI & Verilog",
                "difficulty": "medium",
                "question_text": "In Verilog, which assignment operator should generally be used inside clocked `always @(posedge clk)` blocks to model flip-flops?",
                "options": [{"id": "A", "text": "Blocking (`=`)"}, {"id": "B", "text": "Non-blocking (`<=`)"}, {"id": "C", "text": "Continuous (`assign`)"}, {"id": "D", "text": "Arithmetic (`+=`)"}],
                "correct_option": "B",
                "explanation": "Non-blocking assignments (`<=`) schedule updates simultaneously and avoid race conditions in sequential logic.",
            },
            {
                "topic": "Analog Electronics",
                "difficulty": "easy",
                "question_text": "An ideal operational amplifier (op-amp) has:",
                "options": [{"id": "A", "text": "Zero input impedance and infinite output impedance"}, {"id": "B", "text": "Infinite input impedance and zero output impedance"}, {"id": "C", "text": "Unity open-loop gain"}, {"id": "D", "text": "Zero bandwidth"}],
                "correct_option": "B",
                "explanation": "An ideal op-amp draws zero input current (infinite input impedance) and drives any load cleanly (zero output impedance).",
            },
            {
                "topic": "Embedded C",
                "difficulty": "medium",
                "question_text": "Why is the `volatile` keyword essential for hardware register pointers in Embedded C?",
                "options": [{"id": "A", "text": "It stores the variable in flash memory"}, {"id": "B", "text": "It prevents the compiler from caching or optimizing away reads/writes"}, {"id": "C", "text": "It makes the variable thread-safe across CPUs"}, {"id": "D", "text": "It increases clock speed"}],
                "correct_option": "B",
                "explanation": "`volatile` tells the compiler the memory value can change externally (e.g., ISR or peripheral), so every access must hit hardware.",
            },
        ],
    },
    {
        "title": "EEE & Power Electronics Core Quiz",
        "description": "Essential Electrical & Electronics concepts: transformers, power factor, synchronous machines, and converters.",
        "duration_minutes": 15,
        "passing_percentage": Decimal("60.0"),
        "subject": "EEE & Power Systems",
        "questions": [
            {
                "topic": "Transformers",
                "difficulty": "easy",
                "question_text": "Why does a power transformer NOT operate on steady DC supply?",
                "options": [{"id": "A", "text": "DC has zero frequency, so no changing flux induces EMF"}, {"id": "B", "text": "DC increases hysteresis loss to zero"}, {"id": "C", "text": "Transformers only work above 1 kHz"}, {"id": "D", "text": "Secondary resistance becomes infinite"}],
                "correct_option": "A",
                "explanation": "By Faraday's law, induced EMF requires time-varying flux (dΦ/dt ≠ 0); steady DC produces constant flux and can overheat the primary winding.",
            },
            {
                "topic": "AC Machines",
                "difficulty": "medium",
                "question_text": "The synchronous speed N_s (in RPM) of a 4-pole AC machine supplied at 50 Hz is:",
                "options": [{"id": "A", "text": "750 RPM"}, {"id": "B", "text": "1000 RPM"}, {"id": "C", "text": "1500 RPM"}, {"id": "D", "text": "3000 RPM"}],
                "correct_option": "C",
                "explanation": "N_s = 120f / P = (120 * 50) / 4 = 1500 RPM.",
            },
            {
                "topic": "Power Factor",
                "difficulty": "easy",
                "question_text": "Which device is commonly connected in parallel with inductive industrial loads to improve lagging power factor?",
                "options": [{"id": "A", "text": "Inductor bank"}, {"id": "B", "text": "Capacitor bank"}, {"id": "C", "text": "Series resistor"}, {"id": "D", "text": "Diode bridge"}],
                "correct_option": "B",
                "explanation": "Capacitor banks supply leading reactive power (VARs) locally, reducing net lagging reactive power drawn from the grid.",
            },
            {
                "topic": "Power Electronics",
                "difficulty": "medium",
                "question_text": "A DC-DC Buck converter produces an output voltage that is:",
                "options": [{"id": "A", "text": "Always greater than the input voltage"}, {"id": "B", "text": "Less than or equal to the input voltage (V_out = D * V_in)"}, {"id": "C", "text": "Pure sinusoidal AC"}, {"id": "D", "text": "Always negative"}],
                "correct_option": "B",
                "explanation": "In continuous conduction mode, a buck converter steps down DC voltage proportional to its duty cycle D (0 ≤ D ≤ 1).",
            },
            {
                "topic": "Control Systems",
                "difficulty": "medium",
                "question_text": "In a PID controller, which term is primarily responsible for eliminating steady-state error?",
                "options": [{"id": "A", "text": "Proportional (P)"}, {"id": "B", "text": "Integral (I)"}, {"id": "C", "text": "Derivative (D)"}, {"id": "D", "text": "Gain margin"}],
                "correct_option": "B",
                "explanation": "The Integral term accumulates past error over time and drives the steady-state offset to zero.",
            },
        ],
    },
    {
        "title": "TCS / Infosys Campus Qualifier Mock",
        "description": "Company-style campus placement simulation mixing aptitude, OOP, SQL, networking, and coding logic.",
        "assessment_type": "company_mock",
        "duration_minutes": 20,
        "passing_percentage": Decimal("65.0"),
        "subject": "Company Placement Prep",
        "questions": [
            {
                "topic": "Pseudocode & Complexity",
                "difficulty": "easy",
                "question_text": "What is the time complexity of binary search on a sorted array of size n?",
                "options": [{"id": "A", "text": "O(1)"}, {"id": "B", "text": "O(log n)"}, {"id": "C", "text": "O(n)"}, {"id": "D", "text": "O(n log n)"}],
                "correct_option": "B",
                "explanation": "Each comparison halves the remaining search interval, giving O(log n) worst-case time.",
            },
            {
                "topic": "DBMS",
                "difficulty": "easy",
                "question_text": "Which SQL command permanently removes all rows from a table AND resets auto-increment counters quickly without logging individual row deletes?",
                "options": [{"id": "A", "text": "DELETE"}, {"id": "B", "text": "TRUNCATE"}, {"id": "C", "text": "REMOVE"}, {"id": "D", "text": "FILTER"}],
                "correct_option": "B",
                "explanation": "TRUNCATE is a DDL operation that deallocates data pages quickly while preserving the table schema.",
            },
            {
                "topic": "OOP",
                "difficulty": "easy",
                "question_text": "Method overriding in Java/C++ is an example of:",
                "options": [{"id": "A", "text": "Compile-time polymorphism"}, {"id": "B", "text": "Runtime polymorphism"}, {"id": "C", "text": "Data hiding only"}, {"id": "D", "text": "Static binding"}],
                "correct_option": "B",
                "explanation": "Overridden methods are resolved dynamically at runtime based on the actual object type.",
            },
            {
                "topic": "Networking",
                "difficulty": "easy",
                "question_text": "Which OSI layer is responsible for logical IP addressing and packet routing between networks?",
                "options": [{"id": "A", "text": "Data Link Layer"}, {"id": "B", "text": "Network Layer"}, {"id": "C", "text": "Transport Layer"}, {"id": "D", "text": "Session Layer"}],
                "correct_option": "B",
                "explanation": "The Network Layer (Layer 3) handles IP addressing and routing across interconnected networks.",
            },
            {
                "topic": "Aptitude",
                "difficulty": "medium",
                "question_text": "The ratio of boys to girls in a class is 3:2. If there are 45 students total, how many girls are there?",
                "options": [{"id": "A", "text": "15"}, {"id": "B", "text": "18"}, {"id": "C", "text": "20"}, {"id": "D", "text": "27"}],
                "correct_option": "B",
                "explanation": "Total parts = 3 + 2 = 5. Each part = 45/5 = 9. Girls = 2 * 9 = 18.",
            },
        ],
    },
]

_expanded_quiz_seeded = False


def ensure_expanded_quiz_content(db: Session) -> int:
    """
    Idempotently inserts the 10 expanded topic/company assessments & 50 MCQs.
    Uses batched queries (1 SELECT fast-path, max 4 round-trips on first seed)
    so it stays lightning fast on serverless cold starts against Neon Postgres.
    """
    global _expanded_quiz_seeded
    if _expanded_quiz_seeded:
        return 0

    created_count = 0
    now = datetime.now(timezone.utc)
    try:
        # 1 single round-trip: check which assessment titles already exist
        existing_titles = set(db.scalars(select(Assessment.title)).all())
        missing_blocks = [b for b in EXPANDED_TOPIC_ASSESSMENTS if b["title"] not in existing_titles]
        if not missing_blocks:
            _expanded_quiz_seeded = True
            return 0

        # 1 single round-trip: preload existing questions by text
        existing_questions: Dict[str, Question] = {
            q.question_text: q for q in db.scalars(select(Question)).all()
        }

        new_questions: List[Question] = []
        block_question_map: Dict[str, List[Question]] = {}
        for block in missing_blocks:
            q_objs: List[Question] = []
            for qd in block["questions"]:
                q_text = qd["question_text"]
                q = existing_questions.get(q_text)
                if not q:
                    q = Question(
                        subject=block["subject"],
                        topic=qd["topic"],
                        difficulty=qd["difficulty"],
                        question_text=q_text,
                        question_type="mcq",
                        options=qd["options"],
                        correct_option=qd["correct_option"],
                        explanation=qd["explanation"],
                        marks=1,
                        is_active=True,
                        created_at=now,
                    )
                    existing_questions[q_text] = q
                    new_questions.append(q)
                q_objs.append(q)
            block_question_map[block["title"]] = q_objs

        if new_questions:
            db.add_all(new_questions)

        new_assessments: List[tuple[Assessment, List[Question]]] = []
        for block in missing_blocks:
            assessment = Assessment(
                title=block["title"],
                description=block["description"],
                assessment_type=block.get("assessment_type", "subject_mock"),
                duration_minutes=block["duration_minutes"],
                pass_percentage=block["passing_percentage"],
                is_active=True,
                created_at=now,
            )
            db.add(assessment)
            new_assessments.append((assessment, block_question_map[block["title"]]))

        # Single flush gets primary keys for all new questions & assessments at once
        db.flush()

        links: List[AssessmentQuestion] = []
        for assessment, q_objs in new_assessments:
            for idx, q in enumerate(q_objs, start=1):
                links.append(
                    AssessmentQuestion(
                        assessment_id=assessment.id,
                        question_id=q.id,
                        order_index=idx,
                        marks=1,
                    )
                )
        if links:
            db.add_all(links)

        db.commit()
        created_count = len(new_assessments)
        _expanded_quiz_seeded = True
    except Exception as exc:
        import logging
        logging.getLogger("placementpilot.quiz_seed").exception("Failed to seed expanded quiz bank: %s", exc)
        db.rollback()
    return created_count

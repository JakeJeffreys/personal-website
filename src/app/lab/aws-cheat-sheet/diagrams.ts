// Diagrams are data: boxes (nodes), arrows (edges) and dashed boundaries (groups) in a 320-wide space.
export type Marker = "ink" | "blue" | "red" | "green";
export type Node = { id: string; label: string; x: number; y: number; w: number; h?: number; color?: Marker; text?: boolean };
export type Edge = { from: string; to: string; label?: string; lx?: number; ly?: number; dashed?: boolean; color?: Marker };
export type Group = { label: string; x: number; y: number; w: number; h: number; color?: Marker };
export type Diagram = { h: number; nodes: Node[]; edges: Edge[]; groups?: Group[] };
export type Pattern = {
  id: string;
  title: string;
  use: string;
  gotcha: string;
  flow: string;
  notes: string[];
  diagram: Diagram;
};

export const patterns: Pattern[] = [
  {
    id: "static-site",
    title: "Static site",
    use: "Marketing sites, docs and SPAs with no server code.",
    gotcha: "CloudFront certificates for custom domains must be in us-east-1.",
    flow: "The browser looks up the domain in Route 53, which points to CloudFront. CloudFront serves cached files and fetches misses from a private S3 bucket. ACM supplies the TLS certificate to CloudFront.",
    notes: ["Keep the bucket private and let CloudFront read it with origin access control.", "Invalidate paths or use hashed file names so deploys show up.", "Add a CloudFront function or a 404 rewrite for single-page app routes."],
    diagram: {
      h: 150,
      nodes: [
        { id: "u", label: "Browser", x: 6, y: 62, w: 56 },
        { id: "r", label: "Route 53", x: 104, y: 8, w: 76, color: "blue" },
        { id: "c", label: "CloudFront", x: 104, y: 62, w: 76, color: "blue" },
        { id: "a", label: "ACM cert", x: 104, y: 116, w: 76, color: "green" },
        { id: "s", label: "S3 bucket", x: 236, y: 62, w: 76, color: "red" },
      ],
      edges: [
        { from: "u", to: "r", label: "DNS", lx: -30, ly: -4, dashed: true },
        { from: "u", to: "c" },
        { from: "c", to: "s", label: "OAC" },
        { from: "a", to: "c", label: "TLS", dashed: true, color: "green" },
      ],
    },
  },
  {
    id: "serverless-api",
    title: "Serverless API",
    use: "Spiky or low traffic HTTP APIs where you want no servers to run.",
    gotcha: "Lambda cold starts add latency, and API Gateway cuts requests off at its 29 second default timeout.",
    flow: "A client calls API Gateway, which invokes a Lambda function. The function reads and writes a DynamoDB table. Cognito can authorize requests at the gateway.",
    notes: ["Design DynamoDB keys around your access patterns before you write code.", "Set Lambda concurrency limits so a spike cannot overwhelm downstream systems.", "HTTP APIs are cheaper than REST APIs if you do not need the extra features."],
    diagram: {
      h: 120,
      nodes: [
        { id: "c", label: "Client", x: 2, y: 56, w: 46 },
        { id: "g", label: "API Gateway", x: 64, y: 56, w: 78, color: "blue" },
        { id: "a", label: "Cognito", x: 72, y: 6, w: 60, color: "green" },
        { id: "l", label: "Lambda", x: 160, y: 56, w: 52, color: "red" },
        { id: "d", label: "DynamoDB", x: 234, y: 56, w: 82, color: "blue" },
      ],
      edges: [
        { from: "c", to: "g" },
        { from: "a", to: "g", label: "auth", dashed: true, color: "green" },
        { from: "g", to: "l" },
        { from: "l", to: "d" },
      ],
    },
  },
  {
    id: "container-app",
    title: "Containerized web app",
    use: "Steady web services that need long requests, websockets or a relational database.",
    gotcha: "Health checks that are too strict make the ALB drain healthy tasks.",
    flow: "Users reach an Application Load Balancer. It spreads requests over ECS Fargate tasks in two AZs. The tasks talk to an RDS Multi-AZ database, which keeps a standby in the other AZ.",
    notes: ["Multi-AZ is for failover, not for read scaling. Add read replicas for that.", "Scale tasks on CPU or request count per target.", "Put tasks in private subnets and let only the ALB be public."],
    diagram: {
      h: 150,
      groups: [{ label: "VPC", x: 62, y: 2, w: 256, h: 146 }],
      nodes: [
        { id: "u", label: "Users", x: 4, y: 62, w: 46 },
        { id: "l", label: "ALB", x: 70, y: 62, w: 44, color: "blue" },
        { id: "a", label: "Fargate AZ a", x: 138, y: 24, w: 76, color: "red" },
        { id: "b", label: "Fargate AZ b", x: 138, y: 100, w: 76, color: "red" },
        { id: "d", label: "RDS Multi-AZ", x: 236, y: 62, w: 80, color: "blue" },
      ],
      edges: [
        { from: "u", to: "l" },
        { from: "l", to: "a" },
        { from: "l", to: "b" },
        { from: "a", to: "d" },
        { from: "b", to: "d" },
      ],
    },
  },
  {
    id: "work-queue",
    title: "Async work queue",
    use: "Slow or bursty jobs that should not block the request that started them.",
    gotcha: "Set the queue's visibility timeout to at least the Lambda timeout (AWS suggests 6x) or messages run twice.",
    flow: "A producer sends messages to an SQS queue. A Lambda function polls the queue and processes batches. Messages that fail repeatedly move to a dead-letter queue.",
    notes: ["Standard queues are at-least-once, so make handlers idempotent.", "Alarm on the DLQ depth and redrive messages after the fix.", "Use a FIFO queue only when order matters, since throughput is lower."],
    diagram: {
      h: 120,
      nodes: [
        { id: "p", label: "Producer", x: 2, y: 20, w: 58 },
        { id: "q", label: "SQS queue", x: 84, y: 20, w: 66, color: "blue" },
        { id: "l", label: "Lambda", x: 196, y: 20, w: 54, color: "red" },
        { id: "w", label: "Result", x: 272, y: 20, w: 44 },
        { id: "x", label: "DLQ", x: 96, y: 80, w: 42, color: "red" },
      ],
      edges: [
        { from: "p", to: "q" },
        { from: "q", to: "l", label: "poll" },
        { from: "l", to: "w" },
        { from: "q", to: "x", label: "after N fails", dashed: true, color: "red" },
      ],
    },
  },
  {
    id: "fan-out",
    title: "Fan-out",
    use: "One event must trigger several independent consumers.",
    gotcha: "An SQS queue only receives from the topic if its access policy allows the SNS topic.",
    flow: "A publisher sends one message to an SNS topic. SNS copies it to three SQS queues, one each for email, billing and audit. Each queue is consumed at its own pace.",
    notes: ["Use subscription filter policies so each queue gets only what it needs.", "EventBridge is the better fit when you need content routing across many services or SaaS sources.", "Queues in front of consumers absorb slow or failing downstream systems."],
    diagram: {
      h: 150,
      nodes: [
        { id: "p", label: "Publisher", x: 4, y: 62, w: 60 },
        { id: "t", label: "SNS topic", x: 88, y: 62, w: 64, color: "blue" },
        { id: "a", label: "SQS · email", x: 214, y: 8, w: 84, color: "red" },
        { id: "b", label: "SQS · billing", x: 214, y: 62, w: 84, color: "red" },
        { id: "c", label: "SQS · audit", x: 214, y: 116, w: 84, color: "red" },
      ],
      edges: [
        { from: "p", to: "t" },
        { from: "t", to: "a" },
        { from: "t", to: "b" },
        { from: "t", to: "c" },
      ],
    },
  },
  {
    id: "streaming",
    title: "Streaming analytics",
    use: "Clickstreams and logs you want to query with SQL minutes after they happen.",
    gotcha: "Many tiny files make Athena slow. Batch, compress and partition (Parquet helps).",
    flow: "Apps write records to Kinesis Data Streams. Firehose batches them into S3. Athena queries the S3 data using a schema from the Glue catalog.",
    notes: ["Skip Kinesis Streams and send straight to Firehose if you do not need replay or custom consumers.", "Partition by date to scan less data and pay less.", "Athena bills per data scanned."],
    diagram: {
      h: 130,
      nodes: [
        { id: "a", label: "Apps", x: 2, y: 20, w: 42 },
        { id: "k", label: "Kinesis", x: 62, y: 20, w: 54, color: "blue" },
        { id: "f", label: "Firehose", x: 134, y: 20, w: 58, color: "blue" },
        { id: "s", label: "S3", x: 210, y: 20, w: 36, color: "red" },
        { id: "q", label: "Athena", x: 264, y: 20, w: 52, color: "green" },
        { id: "g", label: "Glue catalog", x: 226, y: 84, w: 82, color: "green" },
      ],
      edges: [
        { from: "a", to: "k" },
        { from: "k", to: "f" },
        { from: "f", to: "s" },
        { from: "s", to: "q" },
        { from: "g", to: "q", dashed: true, color: "green" },
      ],
    },
  },
  {
    id: "vpc",
    title: "VPC basics",
    use: "Any workload that needs private resources plus controlled internet access.",
    gotcha: "A NAT gateway costs per hour and per GB. Use one per AZ for resilience, or a VPC endpoint for S3 and DynamoDB.",
    flow: "The internet reaches an internet gateway attached to the VPC. Each of two AZs has a public subnet that routes to the gateway and holds a NAT gateway, and a private subnet. Private subnets reach the internet through the NAT gateway in their own AZ.",
    notes: ["A subnet is public only because its route table points at the internet gateway.", "Put load balancers in public subnets and apps and databases in private ones.", "Security groups are stateful and per resource. Network ACLs are stateless and per subnet."],
    diagram: {
      h: 196,
      groups: [
        { label: "VPC", x: 4, y: 44, w: 312, h: 150 },
        { label: "AZ a", x: 12, y: 66, w: 144, h: 120, color: "green" },
        { label: "AZ b", x: 164, y: 66, w: 144, h: 120, color: "green" },
      ],
      nodes: [
        { id: "i", label: "Internet", x: 8, y: 6, w: 64 },
        { id: "g", label: "Internet gateway", x: 120, y: 6, w: 100, color: "blue" },
        { id: "pa", label: "public + NAT", x: 22, y: 90, w: 124, color: "blue" },
        { id: "xa", label: "private subnet", x: 22, y: 144, w: 124, color: "red" },
        { id: "pb", label: "public + NAT", x: 174, y: 90, w: 124, color: "blue" },
        { id: "xb", label: "private subnet", x: 174, y: 144, w: 124, color: "red" },
      ],
      edges: [
        { from: "i", to: "g" },
        { from: "g", to: "pa" },
        { from: "g", to: "pb" },
        { from: "xa", to: "pa", label: "out", dashed: true },
        { from: "xb", to: "pb", label: "out", dashed: true },
      ],
    },
  },
  {
    id: "disaster-recovery",
    title: "Disaster recovery tiers",
    use: "Pick the cheapest tier whose recovery time and data loss the business accepts.",
    gotcha: "An untested runbook is a guess. Rehearse failover, and keep backups in another region or account.",
    flow: "Four tiers from cheapest to most expensive. Backup and restore recovers in hours with hours of data loss. Pilot light takes tens of minutes. Warm standby takes minutes with seconds to minutes of data loss. Multi-site active-active recovers in near zero time with near zero data loss.",
    notes: ["RTO is how long you can be down. RPO is how much recent data you can lose.", "Figures are rough guidance from the AWS Well-Architected material, and real numbers depend on your design.", "Pilot light keeps data replicated and core services off. Warm standby runs a scaled-down copy."],
    diagram: {
      h: 164,
      nodes: [
        { id: "a", label: "Backup & restore", x: 4, y: 4, w: 116 },
        { id: "b", label: "Pilot light", x: 4, y: 45, w: 116, color: "blue" },
        { id: "c", label: "Warm standby", x: 4, y: 86, w: 116, color: "green" },
        { id: "d", label: "Multi-site active", x: 4, y: 127, w: 116, color: "red" },
        { id: "ta", label: "RTO hours · RPO hours", x: 138, y: 4, w: 178, text: true },
        { id: "tb", label: "RTO 10s of min · RPO min", x: 138, y: 45, w: 178, text: true },
        { id: "tc", label: "RTO min · RPO sec–min", x: 138, y: 86, w: 178, text: true },
        { id: "td", label: "RTO ~0 · RPO ~0", x: 138, y: 127, w: 178, text: true },
      ],
      edges: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "c", to: "d" },
      ],
    },
  },
];

export type Choice = { name: string; pick: string; tag: string };
export const compares: { title: string; items: Choice[] }[] = [
  {
    title: "Run my code: which one?",
    items: [
      { name: "Lambda", pick: "Event-driven bursts, short tasks (up to 15 min).", tag: "no servers" },
      { name: "Fargate", pick: "Containers that run all the time, without managing hosts.", tag: "containers" },
      { name: "EC2", pick: "Special hardware, big memory, full OS control, steady load.", tag: "full control" },
    ],
  },
  {
    title: "Move messages: which one?",
    items: [
      { name: "SQS", pick: "Buffer work for one consumer group that pulls at its pace.", tag: "queue" },
      { name: "SNS", pick: "Push one message to many subscribers right away.", tag: "fan-out" },
      { name: "EventBridge", pick: "Route events by content between services and SaaS.", tag: "routing" },
      { name: "Kinesis", pick: "Ordered, replayable streams with many readers.", tag: "replay" },
    ],
  },
];

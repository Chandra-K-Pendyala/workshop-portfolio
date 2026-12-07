/**
 * Teaching copy for the simulations. Generic (no personal content), all data fictional.
 * Drafted with an OmniRoute writing model, then checked and corrected for accuracy.
 */

export const k8sCopy = {
  intro:
    'This glass rack is a tiny simulated Kubernetes cluster. Deploy an app, scale it, or break a pod and watch the cluster put it back.',
  concepts: [
    { term: 'Deployment', text: 'Declares the desired state: which container image to run and how many copies.' },
    { term: 'ReplicaSet', text: 'Keeps the requested number of identical pods running, creating or removing pods as needed.' },
    { term: 'Pod', text: 'The smallest unit Kubernetes runs: one or more containers sharing network and storage.' },
    { term: 'Service', text: 'A stable address that sends traffic only to pods that are ready, wherever they are scheduled.' },
    { term: 'Replicas', text: 'Copies of the app running side by side, for redundancy and to share the load.' },
    { term: 'Readiness probe', text: 'A health check; a pod receives traffic only after it passes.' },
    { term: 'Self-healing', text: 'When a pod dies, the ReplicaSet notices the gap and starts a replacement to match the desired count.' },
  ],
};

export const cicdCopy = {
  intro: 'A miniature factory line that turns a code change into a release. Tests and an approval gate guard every step.',
  stages: [
    { name: 'Code', text: 'A change is committed to the repository, which starts the pipeline.' },
    { name: 'Build', text: 'The code is compiled and packaged into an artifact, here a container image.' },
    { name: 'Test', text: 'Automated tests check the new build for regressions before it goes any further.' },
    { name: 'Approval', text: 'A person reviews the release and approves it for production.' },
    { name: 'Deploy', text: 'The approved artifact rolls out to production.' },
  ],
  failNote:
    'When a test fails, the line stops. The broken build never reaches production; the fix comes as a new commit that runs the whole line again.',
};

export const incidentCopy = {
  intro: 'A fictional incident to investigate, step by step. All data here is made up for the demo.',
  steps: [
    { title: 'An alert fires', text: 'p95 latency on the checkout API has been above 800 ms for five minutes.' },
    { title: 'Errors climb', text: 'Timeouts and 5xx responses start appearing on the checkout flow.' },
    {
      title: 'What changed?',
      text: 'A deploy of version 2.4.0 went out minutes before; it lowered the database connection pool from 50 to 5.',
    },
    { title: 'The logs agree', text: 'Requests are timing out while they wait for a free database connection.' },
    {
      title: 'Root cause',
      text: 'Five connections are far too few for normal traffic, so requests queue for the database and time out.',
    },
    { title: 'Mitigate', text: 'Roll back to 2.3.9 first to restore service, then fix forward in the next release.' },
    {
      title: 'Follow-ups',
      text: 'Correct the pool setting, alert on pool saturation, ship config changes behind a canary, and write a blameless review.',
    },
  ],
};

export const awsCopy = {
  intro:
    'An illustrative three-tier AWS architecture, the kind many web applications use. It is a teaching model, not a copy of any real production environment.',
  parts: [
    { id: 'vpc', name: 'VPC', text: 'An isolated virtual network that holds the network pieces of this model; S3 sits outside it.' },
    { id: 'igw', name: 'Internet gateway', text: 'Connects the VPC to the public internet.' },
    { id: 'alb', name: 'Load balancer', text: 'Receives requests in the public subnets and spreads them across EC2 instances in the private subnets.' },
    { id: 'public', name: 'Public subnets', text: 'Have a route to the internet; they hold the load balancer and the NAT gateways.' },
    { id: 'private', name: 'Private subnets', text: 'No direct internet access; they hold the application servers, and the database in separate data subnets.' },
    { id: 'ec2', name: 'EC2 instances', text: 'Run the application, one per availability zone, often in an Auto Scaling group.' },
    { id: 'rds', name: 'RDS database', text: 'The primary database in one zone, with a synchronous standby in another for failover.' },
    { id: 'nat', name: 'NAT gateways', text: 'Let private instances reach out to the internet for updates without accepting inbound traffic.' },
    { id: 's3', name: 'S3 bucket', text: 'Object storage for static assets, uploads and backups.' },
    { id: 'terraform', name: 'Terraform', text: 'The whole model is described as code, so it can be reviewed, versioned and rebuilt the same way every time.' },
  ],
  request: [
    'A visitor’s request arrives at the internet gateway.',
    'The load balancer picks a healthy EC2 instance.',
    'The instance handles the request and queries the database.',
    'RDS answers from the primary; the standby waits in another zone.',
    'The response travels back through the instance and the load balancer.',
    'The reply leaves through the internet gateway to the visitor.',
  ],
};

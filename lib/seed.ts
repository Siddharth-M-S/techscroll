import { createHash } from "node:crypto";
export type Query = (
  sql: string,
  args?: unknown[],
) => Promise<Record<string, unknown>[]>;
export const demoId = "11111111-1111-4111-8111-111111111111";
const examples: Record<number, string[]> = {
  0: [
    "GPT-4o combines several kinds of input in one model.",
    "It can interpret spoken questions as well as typed prompts.",
    "Images can provide context for a question.",
    "The launch focused on faster back-and-forth voice conversations.",
  ],
  1: [
    "Apple introduced three M4 chip options for MacBook Pro.",
    "The lineup includes M4, M4 Pro and M4 Max.",
    "Thunderbolt 5 is available on the M4 Pro and M4 Max models.",
    "An optional nano-texture display reduces glare.",
  ],
  4: [
    "A useful commit message explains the reason for a change.",
    "Keep the subject short and use the imperative mood.",
    "Separate the subject from the body with a blank line.",
    "Use the body to explain what changed and why.",
  ],
  5: [
    "Spot moves inspection sensors through environments built for people.",
    "Four legs help it navigate stairs and uneven ground.",
    "Operators can repeat inspection routes.",
    "Sensor readings help teams compare equipment conditions over time.",
  ],
  6: [
    "Serverless computing shifts infrastructure management to a provider.",
    "Functions can run in response to events.",
    "Capacity adjusts as demand changes.",
    "Usage-based pricing still requires limits and monitoring.",
  ],
};
const entries = [
  [
    "AI",
    "Introducing GPT-4o, a new model for real-time interactions",
    "Explore how one model handles speech, vision and text together, with faster responses across all three.",
    "https://openai.com/index/hello-gpt-4o/",
    "1677442136019-21780ecad995",
  ],
  [
    "Gadgets",
    "Apple unveils MacBook Pro featuring M4 chips",
    "A closer look at the M4 family, Thunderbolt 5 connectivity and the new nano-texture display option.",
    "https://www.apple.com/newsroom/2024/10/apple-unveils-macbook-pro-featuring-m4-family-of-chips/",
    "1517336714731-489689fd1ca8",
  ],
  [
    "AI",
    "But what is a neural network?",
    "3Blue1Brown walks through the maths behind recognising handwritten digits, one layer at a time.",
    "https://www.youtube.com/watch?v=aircAruvnKk",
  ],
  [
    "Gadgets",
    "Technology (@technology)",
    "Explore the public Technology profile on Instagram.",
    "https://www.instagram.com/technology/",
  ],
  [
    "Coding",
    "How to write a good commit message",
    "Seven practical rules for writing Git history your teammates can follow months later.",
    "https://cbea.ms/git-commit/",
    "1461749280684-dccba630e2f6",
  ],
  [
    "Robotics",
    "Meet Spot, the four-legged industrial robot",
    "How a mobile robot navigates industrial sites and collects inspection data.",
    "https://bostondynamics.com/products/spot/",
    "1485827404703-89b55fcc595e",
  ],
  [
    "Cloud",
    "What is serverless computing?",
    "How managed functions scale and what changes when a provider runs the infrastructure.",
    "https://www.cloudflare.com/learning/serverless/what-is-serverless/",
    "1558494949-ef010cbdcc31",
  ],
  [
    "AI",
    "Attention Is All You Need",
    "The original Transformer paper explains how attention replaces recurrence.",
    "https://arxiv.org/abs/1706.03762",
    "1620712943543-bcc4688e7485",
  ],
  [
    "Security",
    "What is a zero trust network?",
    "Identity and device checks for modern security teams.",
    "https://www.cloudflare.com/learning/security/glossary/what-is-zero-trust/",
    "1563986768609-322da13575f3",
  ],
  [
    "Web3",
    "A developer introduction to Ethereum",
    "Explore the blockchain, accounts and smart contracts.",
    "https://ethereum.org/en/developers/docs/intro-to-ethereum/",
    "1622630998477-20aa696ecb05",
  ],
  [
    "Coding",
    "Thinking in React",
    "Build a searchable product table by mapping state to a component hierarchy.",
    "https://react.dev/learn/thinking-in-react",
  ],
  [
    "AI",
    "The Illustrated Transformer",
    "A visual walkthrough of encoders, decoders and self-attention.",
    "https://jalammar.github.io/illustrated-transformer/",
  ],
  [
    "Coding",
    "Learn the TypeScript type system",
    "Start with structural typing and type inference.",
    "https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html",
  ],
  [
    "Cloud",
    "Kubernetes components explained",
    "An overview of nodes, the control plane and cluster networking.",
    "https://kubernetes.io/docs/concepts/overview/components/",
  ],
  [
    "Security",
    "OWASP Top Ten",
    "A starting point for understanding web application security risks.",
    "https://owasp.org/www-project-top-ten/",
  ],
  [
    "Other",
    "How the web works",
    "Follow a request from a browser to a web server.",
    "https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works",
  ],
  [
    "Gadgets",
    "Raspberry Pi 5 hardware overview",
    "A compact single-board computer for electronics projects.",
    "https://www.raspberrypi.com/products/raspberry-pi-5/",
  ],
  [
    "Robotics",
    "ROS 2 documentation",
    "Getting started with open source robotics software.",
    "https://docs.ros.org/en/rolling/",
  ],
  [
    "Cloud",
    "Docker containers explained",
    "Learn the difference between a container and a virtual machine.",
    "https://www.docker.com/resources/what-container/",
  ],
  [
    "Web3",
    "How smart contracts work",
    "Understand how Ethereum executes programs.",
    "https://ethereum.org/en/developers/docs/smart-contracts/",
  ],
];
export async function seed(q: Query) {
  for (const [name, feed] of [
    ["GitHub", "https://github.blog/feed/"],
    ["OpenAI", "https://openai.com/news/rss.xml"],
    ["Cloudflare", "https://blog.cloudflare.com/rss/"],
    ["Mozilla", "https://hacks.mozilla.org/feed/"],
    ["Google", "https://blog.google/rss/"],
  ])
    await q(
      "insert into sources(name,type,url_or_query,active) values($1,'rss',$2,false) on conflict do nothing",
      [name, feed],
    );
  for (const [i, [cat, title, desc, url, photo]] of entries.entries()) {
    const u = new URL(url),
      img = photo
        ? "https://images.unsplash.com/photo-" + photo + "?w=640&q=80"
        : null;
    await q(
      "insert into items(external_id,brief,source_type,source_name,source_url,title,description,url,image_url,category,is_tech,ai_confidence,published_at,created_at) values($1,$11::jsonb,$12,$2,$3,$4,$5,$6,$7,$8,true,1,$10,now()-$9::int*interval '1 minute') on conflict do nothing",
      [
        createHash("sha256").update(url).digest("hex"),
        [
          "OpenAI",
          "Apple",
          "3Blue1Brown",
          "Instagram",
          "Chris Beams",
          "Boston Dynamics",
          "Cloudflare",
        ][i] || u.hostname.replace("www.", ""),
        u.origin,
        title,
        desc,
        url,
        i === 2 ? "https://i.ytimg.com/vi/aircAruvnKk/hqdefault.jpg" : img,
        cat,
        12 + i * 37,
        ["2024-05-13", "2024-10-30"][i] ?? null,
        examples[i]
          ? JSON.stringify({
              sample: true,
              summary: examples[i][0],
              points: examples[i].slice(1),
            })
          : null,
        i === 2 ? "youtube" : i === 3 ? "manual" : "rss",
      ],
    );
  }
}

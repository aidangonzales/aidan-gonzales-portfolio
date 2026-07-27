/**
 * Central place for site content. Swap these placeholders for your real
 * details, then add/remove entries — the UI maps over these arrays, so the
 * page updates automatically.
 */

export const siteConfig = {
  name: "Aidan Gonzales",
  role: "Electrical & Computer Engineering @ UT Austin",
  tagline:
    "I design and build at the intersection of hardware and software — from PCB design to embedded firmware.",
  /**
   * Core technical areas displayed in the Hero.
   * Keep these concise (2-4 words each) for clean visual rhythm.
   */
  focusAreas: [
    "Embedded Systems",
    "Computer Architecture",
    "PCB Design",
    "RTOS",
  ],
  email: "aidan.gonzales@utexas.edu",
  location: "Austin, TX",
  resumeUrl: "/resume.pdf", // Place your PDF in the public/ folder
  // Used for metadataBase and absolute OG image URLs. Update to your deployed domain.
  url: "https://www.aidangonzales.com/",
  socials: {
    github: "https://github.com/aidangonzales",
    linkedin: "https://www.linkedin.com/in/aidangonzales/",
  },
} as const;

export type NavItem = {
  label: string;
  href: string;
};

export const navItems: NavItem[] = [
  { label: "About", href: "#about" },
  { label: "Projects", href: "#projects" },
  { label: "Education", href: "#education" },
  { label: "Experience", href: "#experience" },
  { label: "Contact", href: "#contact" },
];

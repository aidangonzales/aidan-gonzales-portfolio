import Section from "@/components/ui/Section";
import { siteConfig } from "@/data/portfolio";

export default function About() {
  return (
    <Section id="about" eyebrow="About" title="A bit about me">
      <div className="max-w-2xl space-y-4 text-lg leading-relaxed text-muted">
        <p>
          I&apos;m an Electrical &amp; Computer Engineering student at UT Austin passionate about
          bridging the gap between hardware and software. Through my work as the Electronics Team Lead
          for the Longhorn Rocketry Association and my internship at Emerson Electric, I&apos;ve developed
          a strong foundation in embedded systems, RTOS, and PCB design. Currently, I am exploring the world of
          computer architecture.
        </p>
        <p>
          When I&apos;m not in the lab or debugging code, you can find me shooting photos,
          playing the drums, and exploring Austin with my friends. Based in {siteConfig.location}.
        </p>
      </div>
    </Section>
  );
}

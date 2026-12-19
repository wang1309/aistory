import { Header } from "@/types/blocks/header";
import { Hero } from "@/types/blocks/hero";
import { Section } from "@/types/blocks/section";
import { Footer } from "@/types/blocks/footer";
import { Pricing } from "@/types/blocks/pricing";
import { StoryGenerate } from "@/types/blocks/story-generate";

export interface LandingPage {
  header?: Header;
  hero?: Hero;
  branding?: Section;
  introduce?: Section;
  benefit?: Section;
  usage?: Section;
  feature?: Section;
  story_showcase?: Section;
  showcase?: Section;
  stats?: Section;
  pricing?: Pricing;
  testimonial?: Section;
  faq?: Section;
  cta?: Section;
  footer?: Footer;
  story_generate: StoryGenerate
}

export interface PricingPageMetadata {
  title: string;
  description: string;
  keywords: string;
}

export interface PricingPage {
  pricing?: Pricing & { metadata?: PricingPageMetadata };
}

export interface ShowcasePage {
  showcase?: Section;
}

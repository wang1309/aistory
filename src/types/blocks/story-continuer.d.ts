import type { Section } from "./section";

export interface StoryContinuerPage {
  metadata: { title: string; description: string; keywords: string };
  ui: {
    eyebrow: string; title: string; title_highlight: string; subtitle: string;
    breadcrumb_home: string; breadcrumb_current: string;
    story_text_label: string; story_text_hint: string; character_limit_hint: string;
    direction_label: string; length_label: string;
    next_beat_label: string; next_beat_hint: string;
    keep_consistent_label: string; keep_consistent_hint: string;
    ai_model_label: string; generate: string; generating: string; sign_in_to_continue: string;
    result_title: string; output_empty: string; output_empty_hint: string; story_so_far: string;
    copy_result: string; regenerate: string; append_and_continue: string;
    continue_ai_write: string; continue_hint: string;
  };
  placeholders: { story_text: string; next_beat: string; keep_consistent: string };
  directions: Record<"natural" | "tension" | "dialogue" | "twist" | "ending", string>;
  lengths: Record<"short" | "medium" | "long", string>;
  ai_models: { fast: string; fast_description: string; creative: string; creative_description: string };
  validation: { enter_story_text: string; story_text_too_long: string; guidance_too_long: string };
  success: { result_copied: string; appended: string };
  errors: { generation_failed: string; copy_failed: string };
  feature_intro?: Section; how_to_use?: Section; feature_benefits?: Section;
  feature_section?: Section; faq_section?: Section; cta_section?: Section;
  related_tools: { title: string; description: string; more_label: string };
}

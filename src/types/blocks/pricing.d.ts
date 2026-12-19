import { Button } from "@/types/blocks/base/button";

export interface PricingGroup {
  name?: string;
  title?: string;
  description?: string;
  label?: string;
  is_featured?: boolean;
}

export interface PricingItem {
  title?: string;
  description?: string;
  label?: string;
  price?: string;
  original_price?: string;
  currency?: string;
  unit?: string;
  features_title?: string;
  features?: string[];
  button?: Button;
  tip?: string;
  is_featured?: boolean;
  interval: "month" | "year" | "one-time";
  product_id: string;
  product_name?: string;
  amount: number;
  cn_amount?: number;
  currency: string;
  credits?: number;
  valid_months?: number;
  group?: string;
}

export interface PricingFAQ {
  id?: string;
  question: string;
  answer: string;
}

export interface PricingCreditUsage {
  title?: string;
  standard?: string;
  creative?: string;
  ai_writing?: string;
  ai_writing_link?: string;
}

export interface Pricing {
  disabled?: boolean;
  name?: string;
  label?: string;
  title?: string;
  description?: string;
  credit_price?: string;
  credit_usage?: PricingCreditUsage;
  items?: PricingItem[];
  groups?: PricingGroup[];
  faq?: PricingFAQ[];
}

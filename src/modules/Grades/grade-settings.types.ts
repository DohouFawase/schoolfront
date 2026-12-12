export type GradeEvaluationType = { key: string; label: string; active: boolean };
export type GradeCalculationGroup = {
  name?: string;
  types: string[];
  sequence_numbers?: number[];
  method: "simple_average" | "weighted_average";
  weight: number | string;
};

export type SchoolGradeSettings = {
  regime: "trimestrial" | "semestrial";
  default_maximum_score: number | string;
  evaluation_types: GradeEvaluationType[];
  evaluation_counts: Record<string, number>;
  grading_rules: {
    method: "simple_average" | "weighted_average" | "evaluation_coefficients" | "grouped";
    reference_scale: number | string;
    groups?: GradeCalculationGroup[];
    missing_group_policy?: "exclude" | "require_all";
    missing_subject_policy: "exclude" | "require_all" | "zero";
    missing_period_policy: "exclude" | "require_all";
    pass_average?: number | string;
  };
  rounding_rules: { mode: "half_up" | "half_down" | "up" | "down"; decimal_places: number | string };
  ranking_rules: { tie_method: "competition" | "dense" | "ordinal" };
};

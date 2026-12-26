/** Preserve the shop's edited wording, including older templates with a fixed English plural. */
export const deliveryTemplate = (template: string, days: string | number) =>
  String(days).trim() === "1" ? template.replace(/(\{days\}\s+business day)s\b/gi, "$1") : template;

/** "3-7" written out as "3 to 7" with the shop's own words ("{from} to {to}"); anything else is returned as it is. */
export const spokenDays = (days: string, words?: string) => {
  const range = /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(days);
  return range && words ? words.replace("{from}", range[1]).replace("{to}", range[2]) : days;
};

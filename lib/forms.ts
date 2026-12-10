export type Errors = Record<string, string>;

export type FormState = {
  errors: Errors;
  values: Record<string, string>;
};

export const emptyFormState: FormState = { errors: {}, values: {} };

export function read(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

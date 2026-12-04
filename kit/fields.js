// The facts a desk's rules may read. Every desk shares this one vocabulary, so a caller
// fills in one household card and each desk takes only the facts its rules name.
//
// scope "person" facts sit on each person in the household; scope "household" facts sit
// on the household. No field holds a name, an ID number, an address or a phone number.

/**
 * The field catalog: type, scope, a short label and the question to ask when a rule
 * needs the fact and the visitor has not given it.
 */
export const FIELDS = {
  age: {
    scope: "person",
    type: "integer",
    minimum: 0,
    maximum: 120,
    label: "Age",
    question: "How old is this person, in completed years?",
  },
  sex: {
    scope: "person",
    type: "string",
    enum: ["female", "male", "other"],
    label: "Sex",
    question: "Is this person female, male or other?",
  },
  widowed: {
    scope: "person",
    type: "boolean",
    label: "Widowed and not remarried",
    question: "Is this person widowed and not remarried?",
  },
  disability_percent: {
    scope: "person",
    type: "integer",
    minimum: 0,
    maximum: 100,
    label: "Certified disability (%)",
    question: "Does this person have a disability certificate? What percentage does it show (0 if none)?",
  },
  has_bank_account: {
    scope: "person",
    type: "boolean",
    label: "Own bank or post office savings account",
    question: "Does this person have their own bank or post office savings account?",
  },
  income_tax_payer_ever: {
    scope: "person",
    type: "boolean",
    label: "Has ever been an income tax payer",
    question: "Has this person ever been liable to pay income tax?",
  },
  bpl: {
    scope: "household",
    type: "boolean",
    label: "Below the poverty line (BPL)",
    question: "Is the household on the state's below-poverty-line (BPL) list, for example with a BPL ration card?",
  },
  cultivable_land_in_family_name: {
    scope: "household",
    type: "boolean",
    label: "Cultivable land in a family member's name",
    question: "Does the family own cultivable land recorded in a family member's name?",
  },
  any_member_income_tax_last_year: {
    scope: "household",
    type: "boolean",
    label: "Anyone paid income tax last assessment year",
    question: "Did anyone in the family pay income tax in the last assessment year?",
  },
  any_member_govt_employee: {
    scope: "household",
    type: "boolean",
    label: "Anyone is a serving or retired government employee (not MTS, Class IV or Group D)",
    question: "Is anyone in the family a serving or retired central or state government, PSU or local body employee, other than Multi Tasking Staff, Class IV or Group D?",
  },
  any_member_pension_10k: {
    scope: "household",
    type: "boolean",
    label: "Anyone gets a pension of ₹10,000 a month or more (not MTS, Class IV or Group D)",
    question: "Does anyone in the family get a pension of ₹10,000 a month or more, other than a retired MTS, Class IV or Group D employee?",
  },
  any_member_practising_professional: {
    scope: "household",
    type: "boolean",
    label: "Anyone is a registered, practising doctor, engineer, lawyer, CA or architect",
    question: "Is anyone in the family a doctor, engineer, lawyer, chartered accountant or architect who is registered with a professional body and practising?",
  },
  any_member_constitutional_post: {
    scope: "household",
    type: "boolean",
    label: "Anyone holds or held a constitutional post, or was a minister, MP, MLA, MLC, mayor or district panchayat chair",
    question: "Does anyone in the family hold, or have they ever held, a constitutional post, or been a minister, MP, MLA, MLC, mayor of a municipal corporation or chair of a district panchayat?",
  },
  ssy_accounts_open: {
    scope: "household",
    type: "integer",
    minimum: 0,
    maximum: 5,
    label: "Sukanya Samriddhi accounts the family already has",
    question: "How many Sukanya Samriddhi accounts has the family already opened for its daughters?",
  },
};

/**
 * Return the JSON Schema of one field, for a desk's input schema.
 *
 * :param name: The field name in FIELDS.
 * :return: The field's JSON Schema, with its label as the description.
 */
export function fieldSchema(name) {
  const field = FIELDS[name];
  if (!field) {
    throw new Error(`Unknown field "${name}".`);
  }
  // Every field is optional: leave out a fact that is not known, and the rules that need
  // it answer "need_info" with the field's question.
  const schema = { type: field.type, description: `${field.label}. Leave out if not known.` };
  for (const key of ["enum", "minimum", "maximum"]) {
    if (field[key] !== undefined) {
      schema[key] = Array.isArray(field[key]) ? [...field[key]] : field[key];
    }
  }
  return schema;
}

import { SET_FORMAT, setDocumentJsonSchema } from "./document.js"
import { MIN_CATEGORIES, MIN_CATEGORY_QUESTIONS, MIN_RACE_QUESTIONS, RECOMMENDED_CATEGORIES } from "./rules.js"

/** Instructions for an AI writing a set document, with the JSON Schema it must match. */
export const setPrompt = (topic = "<your topic>") => `Write a question set for Know-It-Fall, a party trivia game shown on a TV with phones as controllers. Topic: ${topic}.

Reply with one JSON object only (no prose, no code fence) that matches the JSON Schema at the end.

Shape:
- "format": "${SET_FORMAT}".
- ${RECOMMENDED_CATEGORIES} categories (at least ${MIN_CATEGORIES}) with ${MIN_CATEGORY_QUESTIONS} questions each. Players vote on a category each round, so make the categories distinct and fun to pick between.
- In each category, mostly "mc" questions plus one "tf" and one "number".
- "race": ${MIN_RACE_QUESTIONS} more "mc" questions for the finale, quick to read since speed decides it.

Good questions:
- One clearly right answer that won't go out of date. No trick wording.
- Players get 10 seconds, so keep prompts short and readable on a TV.
- "mc": 4 options of similar length; the wrong ones plausible. "answer" is the right option's exact text.
- "tf": a statement; "answer" is true or false. Mix true and false.
- "number": a whole-number "answer", with "min" and "max" a sensible range that doesn't give the answer away (don't center it). Put the unit in "unit", not the prompt.
- No repeated questions or answers across the set.

JSON Schema:
${JSON.stringify(setDocumentJsonSchema(), null, 2)}
`

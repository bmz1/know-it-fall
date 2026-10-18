import type { GameSet } from "@kif/protocol"

// Hardcoded until the set editor and D1 land (milestone 7).
export const SAMPLE_SET: GameSet = {
  id: "sample",
  title: "Sample set",
  categories: [
    {
      id: "space",
      name: "Space",
      questions: [
        { id: "space-1", kind: "mc", prompt: "Which planet is closest to the Sun?", options: ["Venus", "Mercury", "Mars", "Earth"], correct: 1 },
        { id: "space-2", kind: "tf", prompt: "Venus spins in the opposite direction to most planets.", correct: true },
        { id: "space-3", kind: "mc", prompt: "What is the largest planet in our solar system?", options: ["Saturn", "Neptune", "Jupiter", "Uranus"], correct: 2 },
        { id: "space-4", kind: "mc", prompt: "Who was the first person to walk on the Moon?", options: ["Buzz Aldrin", "Yuri Gagarin", "Neil Armstrong", "Michael Collins"], correct: 2 },
        { id: "space-5", kind: "tf", prompt: "The Sun is a star.", correct: true },
        { id: "space-6", kind: "mc", prompt: "Which planet is known for its prominent rings?", options: ["Mars", "Saturn", "Mercury", "Venus"], correct: 1 },
      ],
    },
    {
      id: "food",
      name: "Food & Drink",
      questions: [
        { id: "food-1", kind: "mc", prompt: "Which country is the origin of the dish paella?", options: ["Italy", "Mexico", "Spain", "Portugal"], correct: 2 },
        { id: "food-2", kind: "tf", prompt: "Peanuts are a type of legume, not a nut.", correct: true },
        { id: "food-3", kind: "mc", prompt: "What is the main ingredient of guacamole?", options: ["Avocado", "Tomato", "Lime", "Pea"], correct: 0 },
        { id: "food-4", kind: "mc", prompt: "Which spice is the most expensive by weight?", options: ["Vanilla", "Cardamom", "Cinnamon", "Saffron"], correct: 3 },
        { id: "food-5", kind: "tf", prompt: "White chocolate contains cocoa solids.", correct: false },
        { id: "food-6", kind: "mc", prompt: "Mozzarella is traditionally made from the milk of which animal?", options: ["Goat", "Water buffalo", "Sheep", "Camel"], correct: 1 },
      ],
    },
    {
      id: "geo",
      name: "Geography",
      questions: [
        { id: "geo-1", kind: "mc", prompt: "What is the capital of Australia?", options: ["Sydney", "Melbourne", "Canberra", "Perth"], correct: 2 },
        { id: "geo-2", kind: "tf", prompt: "The Nile flows north.", correct: true },
        { id: "geo-3", kind: "mc", prompt: "Which is the largest ocean?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], correct: 3 },
        { id: "geo-4", kind: "mc", prompt: "Mount Kilimanjaro is in which country?", options: ["Kenya", "Tanzania", "Uganda", "Ethiopia"], correct: 1 },
        { id: "geo-5", kind: "tf", prompt: "Iceland is covered in more ice than Greenland.", correct: false },
        { id: "geo-6", kind: "mc", prompt: "Which country has the most natural lakes?", options: ["Canada", "Russia", "Finland", "USA"], correct: 0 },
      ],
    },
    {
      id: "animals",
      name: "Animals",
      questions: [
        { id: "animals-1", kind: "mc", prompt: "What is the fastest land animal?", options: ["Lion", "Pronghorn", "Cheetah", "Greyhound"], correct: 2 },
        { id: "animals-2", kind: "tf", prompt: "An octopus has three hearts.", correct: true },
        { id: "animals-3", kind: "mc", prompt: "What is a group of crows called?", options: ["A murder", "A flock", "A pride", "A parliament"], correct: 0 },
        { id: "animals-4", kind: "mc", prompt: "Which mammal can truly fly?", options: ["Flying squirrel", "Bat", "Sugar glider", "Colugo"], correct: 1 },
        { id: "animals-5", kind: "tf", prompt: "Goldfish have a memory span of only three seconds.", correct: false },
        { id: "animals-6", kind: "mc", prompt: "How many legs does a spider have?", options: ["6", "8", "10", "12"], correct: 1 },
      ],
    },
  ],
  race: [
    { id: "race-1", kind: "mc", prompt: "How many continents are there?", options: ["5", "6", "7", "8"], correct: 2 },
    { id: "race-2", kind: "mc", prompt: "What color do you get by mixing blue and yellow?", options: ["Green", "Purple", "Orange", "Brown"], correct: 0 },
    { id: "race-3", kind: "mc", prompt: "Which is the smallest prime number?", options: ["0", "1", "2", "3"], correct: 2 },
    { id: "race-4", kind: "mc", prompt: "Which gas do plants absorb from the air?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Helium"], correct: 2 },
    { id: "race-5", kind: "mc", prompt: "How many sides does a hexagon have?", options: ["5", "6", "7", "8"], correct: 1 },
    { id: "race-6", kind: "mc", prompt: "What is the chemical symbol for gold?", options: ["Go", "Gd", "Au", "Ag"], correct: 2 },
    { id: "race-7", kind: "mc", prompt: "Who painted the Mona Lisa?", options: ["Michelangelo", "Leonardo da Vinci", "Raphael", "Donatello"], correct: 1 },
    { id: "race-8", kind: "mc", prompt: "What is the freezing point of water in °F?", options: ["0", "32", "100", "212"], correct: 1 },
    { id: "race-9", kind: "mc", prompt: "Which instrument has 88 keys?", options: ["Organ", "Accordion", "Piano", "Harpsichord"], correct: 2 },
    { id: "race-10", kind: "mc", prompt: "How many minutes are in a day?", options: ["1,440", "1,240", "2,400", "1,000"], correct: 0 },
  ],
}

// What the fake AI knows: one topic, with questions whose answers the tests
// can look up.

export const NOTES = `# Cellular respiration
Cellular respiration releases energy from glucose in three main stages, and the cell stores that energy in ATP.

## Glycolysis
Glycolysis happens in the cytoplasm. It splits one glucose molecule into two pyruvate molecules, giving a net gain of two ATP and two NADH. Glycolysis does not need oxygen, so it can run when a muscle is working hard. The pyruvate it makes still holds most of the energy that was in the glucose, which is why the later stages matter so much.

## Krebs cycle
Pyruvate enters the mitochondrial matrix and is converted to acetyl-CoA. Each turn of the Krebs cycle releases two molecules of carbon dioxide. The cycle produces NADH and FADH2, which carry electrons to the electron transport chain. By the end of the cycle, every carbon that was in the glucose has left the cell as gas you breathe out.

## Electron transport chain
The electron transport chain sits in the inner mitochondrial membrane. It pumps protons to build a gradient across the membrane. ATP synthase uses the flow of protons back across the membrane to make most of the ATP. Oxygen is the final electron acceptor and forms water.`;

export type Bank = { kind: "mcq" | "short" | "cloze"; prompt: string; choices?: string[]; correct?: number; answer?: string; quote: string; explain: string; concept: string };

export const BANK: Bank[] = [
  { kind: "mcq", prompt: "Where in the cell does glycolysis take place?", choices: ["Mitochondrial matrix", "Cytoplasm", "Nucleus", "Inner membrane"], correct: 1, quote: "Glycolysis happens in the cytoplasm.", explain: "It runs before anything enters the mitochondrion.", concept: "Site of glycolysis" },
  { kind: "cloze", prompt: "One glucose is split into two molecules of ____.", answer: "pyruvate", quote: "It splits one glucose molecule into two pyruvate molecules", explain: "Six carbons become two sets of three.", concept: "Products of glycolysis" },
  { kind: "short", prompt: "Why can glycolysis keep going in a sprinting muscle?", answer: "It does not need oxygen", quote: "Glycolysis does not need oxygen, so it can run when a muscle is working hard.", explain: "Oxygen only matters at the last stage.", concept: "Glycolysis without oxygen" },
  { kind: "mcq", prompt: "What is the net ATP yield when one glucose goes through glycolysis?", choices: ["Zero", "Two", "Four", "Thirty"], correct: 1, quote: "giving a net gain of two ATP and two NADH", explain: "Four are made but two are spent first.", concept: "Glycolysis yield" },
  { kind: "mcq", prompt: "Which gas leaves the Krebs cycle?", choices: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], correct: 2, quote: "Each turn of the Krebs cycle releases two molecules of carbon dioxide.", explain: "The carbons of glucose end up here.", concept: "Carbon dioxide release" },
  { kind: "cloze", prompt: "Before the Krebs cycle, pyruvate is converted to ____.", answer: "acetyl-CoA", quote: "Pyruvate enters the mitochondrial matrix and is converted to acetyl-CoA.", explain: "This links the two stages.", concept: "Acetyl-CoA" },
  { kind: "short", prompt: "What job do NADH and FADH2 do after the cycle makes them?", answer: "They carry electrons to the electron transport chain", quote: "The cycle produces NADH and FADH2, which carry electrons to the electron transport chain.", explain: "They are delivery trucks for electrons.", concept: "Electron carriers" },
  { kind: "mcq", prompt: "Which compartment hosts the Krebs cycle?", choices: ["Cytoplasm", "Mitochondrial matrix", "Ribosome", "Cell wall"], correct: 1, quote: "Pyruvate enters the mitochondrial matrix and is converted to acetyl-CoA.", explain: "The matrix is the inside of the mitochondrion.", concept: "Site of the Krebs cycle" },
  { kind: "mcq", prompt: "What does oxygen do at the end of respiration?", choices: ["Splits glucose", "Accepts electrons", "Pumps protons", "Makes pyruvate"], correct: 1, quote: "Oxygen is the final electron acceptor and forms water.", explain: "Without it the chain backs up.", concept: "Final electron acceptor" },
  { kind: "cloze", prompt: "Protons flowing back through ATP ____ drive most ATP production.", answer: "synthase", quote: "ATP synthase uses the flow of protons back across the membrane to make most of the ATP.", explain: "It turns like a water wheel.", concept: "ATP synthase" },
  { kind: "short", prompt: "What does the transport chain build by pumping protons?", answer: "A proton gradient across the membrane", quote: "It pumps protons to build a gradient across the membrane.", explain: "The gradient stores the energy.", concept: "Proton gradient" },
  { kind: "mcq", prompt: "Which membrane holds the electron transport chain?", choices: ["Outer mitochondrial membrane", "Cell membrane", "Inner mitochondrial membrane", "Nuclear envelope"], correct: 2, quote: "The electron transport chain sits in the inner mitochondrial membrane.", explain: "Its folds give it lots of room.", concept: "Site of the chain" },
];

export const answerOf = (q: Bank) => (q.kind === "mcq" ? q.choices![q.correct!] : q.answer!);

export const TEACH = (title: string) => `### Take a guess
You sprint for a bus and your muscles run short of air. What happens to **${title}**?
- [ ] Everything stops at once || Some of it needs no oxygen, so not everything stops.
- [x] The part that needs no oxygen carries on || Yes. Only the last stage waits for oxygen.
- [ ] It speeds up everywhere || The stages that need oxygen can't.
---
### Big idea
${title} is one stage of a relay: each stage **hands its energy on** to the next. [§2]
---
### How it works
1. Glucose is split in two.
2. The pieces enter the mitochondrion.
3. Their electrons power the last stage. [§4]
---
### Diagram
\`\`\`mermaid
flowchart LR
  A[Glucose] --> B[Pyruvate]
  B --> C[Carbon dioxide]
\`\`\`
---
### Your turn
A cell has plenty of glucose but no oxygen. Which stage can still run?
- [ ] Electron transport chain || Oxygen is what clears the end of the chain.
- [x] Glycolysis || Right. It happens in the cytoplasm without oxygen.
---
### Watch out
Breathing and cellular respiration aren't the same thing. One moves air, the other releases energy.`;

export const PRIMER = NOTES;

export const NOTES_MD = `# Cellular respiration

## Big picture
Cells release energy from glucose in three stages and store it as ATP. [§1]

## Glycolysis
- Happens in the **cytoplasm** and needs no oxygen. [§2]
- Nets two ATP and two NADH. [§2]

## Electron transport chain
- Pumps protons, then ATP synthase makes most of the ATP. [§4]
- Oxygen is the final electron acceptor. [§4]

## Common mix-ups
- Oxygen is used at the end, not in glycolysis. [§4]`;

export const SHEET = `## Know these cold
- **Glycolysis**: cytoplasm, no oxygen, net two ATP. [§2]
- **Krebs cycle**: matrix, releases carbon dioxide. [§3]
- **Transport chain**: inner membrane, most of the ATP. [§4]

## Don't mix up
- NADH carries electrons; ATP carries energy the cell can spend. [§3]

## If you go blank
- Follow the carbon, then follow the electrons.`;

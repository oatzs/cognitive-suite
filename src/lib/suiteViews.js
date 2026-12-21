import { Box, BrainCircuit, ChartNoAxesCombined, Columns2, Info, MessagesSquare, Network, Sigma } from '@lucide/svelte'
import { isWeb } from './routing.js'

export const exercises = [
  {
    id: 'quad-box',
    label: 'N-Back',
    icon: Box,
    skill: 'Working Memory & Focus',
    description: 'N-Back is the gold standard for working memory capacity (WMC) and attentional updating. Unlike simple short-term memory drills, N-Back requires you to continuously maintain, update, and match incoming sensory streams (position, sound, shape, color) against items presented N trials ago while discarding obsolete information.',
    tip: 'I recommend starting at 2D Dual N-Back level 2 and grinding that for a bit before switching to 3D Quad N-Back permanently.',
  },
  {
    id: 'docct',
    label: 'Cognitive Control Training',
    shortLabel: 'CCT',
    icon: Sigma,
    skill: 'Executive Functioning',
    description: 'This will literally supercharge your executive functioning and is the ADHD gigakiller. CCT acts as heavy “strength training” for your brain’s executive filtering system, strengthening top-down connections between the Dorsolateral Prefrontal Cortex (dlPFC) and the Anterior Cingulate Cortex (ACC). By forcing continuous mental calculations under relentless, adaptive time pressure, CCT desensitizes the limbic system to frustration, lowers task-start friction, reduces rumination, and builds top-down self-regulation.',
    tip: 'I suggest starting at 15 minutes, adaptive, with a minimum interval of 0.6 seconds.',
  },
  {
    id: 'syllogimous',
    label: 'Relational Reasoning Training',
    shortLabel: 'RRT',
    icon: Network,
    skill: 'Fluid Reasoning',
    description: 'Grounded in Relational Frame Theory (RFT), RRT is designed to directly target Fluid Reasoning (Gf / FRI) and first-principles problem-solving. By evaluating complex relational matrices (such as spatial, comparative, distinction, and temporal logic), RRT trains the brain to construct and integrate dynamic spatial mental maps on the fly.',
    tip: 'Both timed and untimed play count in Statistics. Take breaks after answering, before you press NEXT. For more practice tips, see the ULTIMATE RRT GUIDE on the Mindbuilding Discord server forum.',
  },
  {
    id: 'ict',
    label: 'Inhibitory Control Training',
    shortLabel: 'ICT',
    icon: BrainCircuit,
    skill: 'Impulse control',
    description: 'While CCT builds top-down executive drive, ICT targets bottom-up response inhibition and proactive “stopping power”. Utilizing high-speed Go/No-Go (GNG) or Stop-Signal Task (SST) mechanics, ICT establishes a fast motor response impulse and forces your brain to instantly freeze and cancel action cues when an unexpected stop signal appears. It directly curbs impulsivity, compulsions, and automatic habit loops (such as doomscrolling or reflexive tab-switching).',
    tip: 'I suggest alternating this with CCT, doing 300–400 trials a day of mixed Go/No-Go.',
  },
  {
    id: 'posner',
    label: 'Posner',
    icon: Columns2,
    skill: 'Semantic Long-Term Memory Retrieval',
    description: 'Adaptive Posner targets Semantic Long-Term Memory Retrieval (LTMR) speed. By requiring rapid, millisecond-level rule evaluations across visual word and symbol pairs, Posner minimizes semantic encoding and retrieval latency. Real-world transfer includes eliminating “tip-of-the-tongue” word-finding delays, boosting reading speed and text decoding fluency, and improving long-term memory accessibility.',
    tip: isWeb(window.location)
      ? 'Start with classic mode and when you can consistently hit level 8-10 switch to Advanced (multi) mode. Timed, 15 minutes, and adaptive are good.'
      : null,
  },
]

export const views = [
  { id: 'info', label: 'Info', icon: Info },
  { id: 'anecdotes', label: 'Anecdotes', icon: MessagesSquare },
  ...exercises,
  { id: 'statistics', label: 'Statistics', shortLabel: 'Stats', icon: ChartNoAxesCombined },
]

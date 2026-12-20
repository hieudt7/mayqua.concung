import type { Question } from '../types';
import type { Response } from './AnswerValidator';
import { CountObjectsGame } from '../games/CountObjectsGame';
import { SelectAnswerGame } from '../games/SelectAnswerGame';
import { MatchPairsGame } from '../games/MatchPairsGame';
import { CompareGroupsGame } from '../games/CompareGroupsGame';
import { SequenceGame } from '../games/SequenceGame';
import { VisualArithmeticGame } from '../games/VisualArithmeticGame';
import { FindDifferentGame } from '../games/FindDifferentGame';
import { TraceLetterGame } from '../games/TraceLetterGame';
import { BuildSyllableGame } from '../games/BuildSyllableGame';
import { MissingLetterGame } from '../games/MissingLetterGame';
import { EquationGame } from '../games/EquationGame';
import { EquationFillGame } from '../games/EquationFillGame';

interface Props {
  question: Question;
  locked: boolean;
  onSubmit: (r: Response) => void;
}

/** One component per game type (12), not per question. Selection is by `question.type`. */
export function QuestionRenderer({ question: q, locked, onSubmit }: Props) {
  const common = { locked, onSubmit: onSubmit as never };
  switch (q.type) {
    case 'COUNT_OBJECTS': return <CountObjectsGame q={q} {...common} />;
    case 'SELECT_ANSWER': return <SelectAnswerGame q={q} {...common} />;
    case 'MATCH_PAIRS': return <MatchPairsGame q={q} {...common} />;
    case 'COMPARE_GROUPS': return <CompareGroupsGame q={q} {...common} />;
    case 'SEQUENCE': return <SequenceGame q={q} {...common} />;
    case 'VISUAL_ARITHMETIC': return <VisualArithmeticGame q={q} {...common} />;
    case 'FIND_DIFFERENT': return <FindDifferentGame q={q} {...common} />;
    case 'TRACE_LETTER': return <TraceLetterGame q={q} {...common} />;
    case 'BUILD_SYLLABLE': return <BuildSyllableGame q={q} {...common} />;
    case 'MISSING_LETTER': return <MissingLetterGame q={q} {...common} />;
    case 'EQUATION': return <EquationGame q={q} {...common} />;
    case 'EQUATION_FILL': return <EquationFillGame q={q} {...common} />;
  }
}

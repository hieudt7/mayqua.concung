import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Page } from '@/shared/components/ui';
import { questionById } from './questionBank';
import { QuestionRenderer } from './engine/QuestionRenderer';
import { validateAnswer, type Response } from './engine/AnswerValidator';

/** Development-only: render any single question by id to review layout and content (route /dev/q/:id). */
export default function DevQuestionPage() {
  const { id = '' } = useParams();
  const q = questionById(id);
  const [last, setLast] = useState<string>('—');
  if (!q) return <Page><p className="title">Unknown question {id}</p></Page>;
  return (
    <Page bg={q.subject === 'math' ? 'math' : 'alphabet'}>
      <div className="page-center" style={{ maxWidth: 980 }}>
        <div className="card"><h1 style={{ fontSize: 28 }}>{q.id} · {q.type} · {q.skillId}</h1><p>{q.prompt}</p><p>🔊 {q.voicePrompt}</p></div>
        <QuestionRenderer question={q} locked={false} onSubmit={(r: Response) => setLast(`${validateAnswer(q, r) ? 'CORRECT' : 'WRONG'} ${JSON.stringify(r.value)}`)} />
        <p data-testid="result" className="subtitle">{last}</p>
      </div>
    </Page>
  );
}

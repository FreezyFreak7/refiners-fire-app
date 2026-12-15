import React from 'react';
import QuizPlayer from './QuizPlayer';
import { Page, P } from '../ui/Pippin';
import type { Quiz } from '../../utils/quiz';

interface QuizPlayScreenProps {
  quiz: Quiz;
  /** Shown as "Shared by …" for a quiz opened from a link. */
  byline?: string;
  onExit: () => void;
}

/** A quiz played on its own page, rather than inline in the profile. */
const QuizPlayScreen: React.FC<QuizPlayScreenProps> = ({ quiz, byline, onExit }) => (
  <Page onBack={onExit} backLabel="Leave">
    {byline && <div className="mb-3" style={{ fontWeight: 800, fontSize: 13, letterSpacing: '.08em', color: P.sky }}>SHARED BY {byline.toUpperCase()}</div>}
    <QuizPlayer quiz={quiz} onExit={onExit} />
  </Page>
);

export default QuizPlayScreen;

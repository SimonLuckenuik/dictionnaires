import { createContext, useContext } from 'react';

/**
 * Exam rules in force: 'bilingual' has no definitions, 'french' has no translations.
 * Either built into an exam edition, where the forbidden content does not exist, or chosen as
 * practice in the everyday version, where it is only hidden.
 */
export type Exam = 'bilingual' | 'french' | undefined;

export const builtInExam = document.documentElement.dataset.exam as Exam;

export const ExamContext = createContext<Exam>(builtInExam);
export const useExam = () => useContext(ExamContext);

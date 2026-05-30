import { randomUUID } from "node:crypto";
import {
  type CreateQuizRequestDto,
  DEFAULT_QUESTION_DURATION_SECONDS,
  type QuizDto,
  type QuizOptionDto,
  type QuizQuestionDto,
  type UpdateQuizRequestDto,
} from "@quiz/shared";

interface QuizProps {
  createdAt: Date;
  hostId: string;
  id: string;
  questions: QuizQuestionDto[];
  title: string;
  updatedAt: Date;
}

interface NewQuizProps extends CreateQuizRequestDto {
  hostId: string;
  id: string;
  now?: Date;
}

export class Quiz {
  private constructor(private readonly props: QuizProps) {}

  get id(): string {
    return this.props.id;
  }

  get hostId(): string {
    return this.props.hostId;
  }

  static createNew(props: NewQuizProps): Quiz {
    const now = props.now ?? new Date();
    return new Quiz({
      createdAt: now,
      hostId: props.hostId,
      id: props.id,
      questions: buildQuestions(props.questions),
      title: validateTitle(props.title),
      updatedAt: now,
    });
  }

  static rehydrate(props: QuizProps): Quiz {
    return new Quiz({
      ...props,
      questions: buildQuestions(props.questions),
      title: validateTitle(props.title),
    });
  }

  update(input: UpdateQuizRequestDto, now = new Date()): Quiz {
    return new Quiz({
      ...this.props,
      questions: input.questions ? buildQuestions(input.questions) : this.props.questions,
      title: input.title === undefined ? this.props.title : validateTitle(input.title),
      updatedAt: now,
    });
  }

  toDto(): QuizDto {
    return {
      createdAt: this.props.createdAt.toISOString(),
      hostId: this.props.hostId,
      id: this.props.id,
      questions: this.props.questions,
      title: this.props.title,
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) {
    throw new Error("Quiz title is required");
  }

  return trimmed;
}

function buildQuestions(questions: CreateQuizRequestDto["questions"]): QuizQuestionDto[] {
  if (questions.length === 0) {
    throw new Error("Quiz must have at least one question");
  }

  return questions.map((question) => {
    const text = question.text.trim();
    if (!text) {
      throw new Error("Question text is required");
    }

    const options = buildOptions(question.options);
    if (!options.some((option) => option.isCorrect)) {
      throw new Error("Question must have at least one correct option");
    }

    const durationSeconds = question.durationSeconds ?? DEFAULT_QUESTION_DURATION_SECONDS;
    if (!Number.isInteger(durationSeconds) || durationSeconds <= 0) {
      throw new Error("Question duration must be a positive integer");
    }

    return {
      durationSeconds,
      id: "id" in question && typeof question.id === "string" ? question.id : randomUUID(),
      options,
      text,
    };
  });
}

function buildOptions(
  options: CreateQuizRequestDto["questions"][number]["options"],
): QuizOptionDto[] {
  if (options.length === 0) {
    throw new Error("Question must have at least one option");
  }

  return options.map((option) => {
    const text = option.text.trim();
    if (!text) {
      throw new Error("Option text is required");
    }

    return {
      id: "id" in option && typeof option.id === "string" ? option.id : randomUUID(),
      isCorrect: option.isCorrect,
      text,
    };
  });
}

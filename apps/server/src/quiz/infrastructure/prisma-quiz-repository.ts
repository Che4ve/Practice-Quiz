import type { PrismaClient } from "@prisma/client";
import { Quiz } from "../domain/quiz";
import type { QuizRepository } from "../domain/quiz-repository";

interface PrismaQuizRecord {
  createdAt: Date;
  hostId: string;
  id: string;
  questions: Array<{
    durationSeconds: number;
    id: string;
    options: Array<{
      id: string;
      isCorrect: boolean;
      text: string;
    }>;
    text: string;
  }>;
  title: string;
  updatedAt: Date;
}

export class PrismaQuizRepository implements QuizRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async delete(id: string): Promise<void> {
    await this.prisma.quiz.deleteMany({
      where: {
        id,
      },
    });
  }

  async findByHostId(hostId: string): Promise<Quiz[]> {
    const records = await this.prisma.quiz.findMany({
      include: quizInclude,
      orderBy: {
        createdAt: "desc",
      },
      where: {
        hostId,
      },
    });

    return records.map(mapQuizRecord);
  }

  async findById(id: string): Promise<Quiz | null> {
    const record = await this.prisma.quiz.findUnique({
      include: quizInclude,
      where: {
        id,
      },
    });

    return record ? mapQuizRecord(record) : null;
  }

  async save(quiz: Quiz): Promise<Quiz> {
    const dto = quiz.toDto();

    await this.prisma.$transaction(async (transaction) => {
      await transaction.question.deleteMany({
        where: {
          quizId: dto.id,
        },
      });
      await transaction.quiz.upsert({
        create: {
          createdAt: new Date(dto.createdAt),
          hostId: dto.hostId,
          id: dto.id,
          title: dto.title,
          updatedAt: new Date(dto.updatedAt),
        },
        update: {
          title: dto.title,
          updatedAt: new Date(dto.updatedAt),
        },
        where: {
          id: dto.id,
        },
      });

      await Promise.all(
        dto.questions.map((question, questionIndex) =>
          transaction.question.create({
            data: {
              durationSeconds: question.durationSeconds,
              id: question.id,
              options: {
                create: question.options.map((option, optionIndex) => ({
                  id: option.id,
                  isCorrect: option.isCorrect,
                  order: optionIndex,
                  text: option.text,
                })),
              },
              order: questionIndex,
              quizId: dto.id,
              text: question.text,
            },
          }),
        ),
      );
    });

    return quiz;
  }
}

const quizInclude = {
  questions: {
    include: {
      options: {
        orderBy: {
          order: "asc" as const,
        },
      },
    },
    orderBy: {
      order: "asc" as const,
    },
  },
};

function mapQuizRecord(record: PrismaQuizRecord): Quiz {
  return Quiz.rehydrate({
    createdAt: record.createdAt,
    hostId: record.hostId,
    id: record.id,
    questions: record.questions.map((question) => ({
      durationSeconds: question.durationSeconds,
      id: question.id,
      options: question.options.map((option) => ({
        id: option.id,
        isCorrect: option.isCorrect,
        text: option.text,
      })),
      text: question.text,
    })),
    title: record.title,
    updatedAt: record.updatedAt,
  });
}

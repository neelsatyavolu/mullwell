"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "../Icon";
import { Well } from "../Well";
import { setStats } from "@/lib/client/derived";
import { useLibrary } from "@/lib/client/store";
import { setForTopic } from "@/lib/study/assignment";
import { levelPercent } from "@/lib/study/well";
import type { StudySet } from "@/lib/study/types";

// Topics to learn one at a time. A topic already started opens where it was
// left; any other starts a quick lesson.

type Props = { topics: { name: string; note?: string }[]; sets: StudySet[]; /** Starts a lesson and returns its set. */ onLearn: (topic: string) => string };

export function TopicList({ topics, sets, onLearn }: Props) {
  const router = useRouter();
  const { library } = useLibrary();
  return (
    <ul className="rows">
      {topics.map(({ name, note }) => {
        const set = setForTopic(sets, name);
        const text = <span className="row-text"><span className="row-title">{name}</span>{note && <span className="small muted">{note}</span>}</span>;
        if (!set) {
          return (
            <li key={name} className="row-item">
              {text}
              <button type="button" className="btn btn-sm" aria-label={`Learn ${name}`} onClick={() => router.push(`/set/${onLearn(name)}`)}>Learn</button>
            </li>
          );
        }
        const stats = setStats(library, set.id);
        return (
          <li key={name}>
            <Link href={`/set/${set.id}`} className="row-item">
              {text}
              <span className="row-end">
                <span className="small muted num">{stats.lesson ? `Step ${stats.lesson.step} of ${stats.lesson.total}` : stats.ready ? `${levelPercent(stats.level)}% full` : "Started"}</span>
                {stats.ready > 0 && <Well level={stats.level} size="sm" className="well-rim row-hide" />}
                <span className="icon-go"><Icon name="arrowRight" /></span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

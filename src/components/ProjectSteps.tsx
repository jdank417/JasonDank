import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Project } from '@/data/projects';

/** Step through the case studies without going back to the list. */
export default function ProjectSteps({ prev, next }: { prev: Project; next: Project }) {
  return (
    <nav aria-label="More projects" className="flex shrink-0 gap-2">
      <StepLink project={prev} direction="previous" />
      <StepLink project={next} direction="next" />
    </nav>
  );
}

function StepLink({ project, direction }: { project: Project; direction: 'previous' | 'next' }) {
  const label = `${direction === 'previous' ? 'Previous' : 'Next'} project: ${project.title.split(' — ')[0]}`;
  const Icon = direction === 'previous' ? ArrowLeft : ArrowRight;
  return (
    <Link
      href={`/projects/${project.id}`}
      aria-label={label}
      title={label}
      className="press inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-muted transition-colors hover:border-foreground hover:text-foreground"
    >
      <Icon className="h-4 w-4" />
    </Link>
  );
}

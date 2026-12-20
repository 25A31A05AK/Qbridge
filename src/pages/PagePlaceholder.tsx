import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Button, Card, Pill } from '../components/ui/Primitives';

interface PagePlaceholderProps {
  badge: string;
  title: string;
  description: string;
  phaseNote: string;
}

export function PagePlaceholder({
  badge,
  title,
  description,
  phaseNote,
}: PagePlaceholderProps) {
  return (
    <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
      <Card className="p-8 sm:p-10 space-y-5">
        <Pill tone="cyan" live>
          {badge}
        </Pill>
        <h1 className="text-3xl sm:text-4xl text-white">{title}</h1>
        <p className="text-base text-[#C6C5D5] max-w-2xl leading-relaxed">{description}</p>
        <p className="text-xs text-[#A1A1AA] border-t border-white/10 pt-4">{phaseNote}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/lab">
            <Button variant="primary">
              Launch Lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">Back to Home</Button>
          </Link>
        </div>
      </Card>
    </section>
  );
}

import { Compass, Lightbulb, Scale, Target } from 'lucide-react';
import { BrandLogo } from './BrandLogo.tsx';

interface StarterPrompt {
  title: string;
  prompt: string;
  icon: typeof Compass;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    title: 'Decision Clarity',
    prompt: 'Help me weigh two tough career paths using second-order thinking and hidden trade-offs.',
    icon: Scale,
  },
  {
    title: 'Deep Learning',
    prompt: 'Explain systems thinking from first principles with one practical everyday example.',
    icon: Lightbulb,
  },
  {
    title: 'Strategic Focus',
    prompt: 'I feel busy all day without meaningful progress. Help me diagnose what actually matters.',
    icon: Target,
  },
  {
    title: 'Overcoming Bias',
    prompt: 'What cognitive biases could be distorting how I view a difficult personal disagreement?',
    icon: Compass,
  },
];

interface EmptyChatStateProps {
  onSelectPrompt: (prompt: string) => void;
}

export function EmptyChatState({ onSelectPrompt }: EmptyChatStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-2xl text-center">
        <BrandLogo size="lg" className="mx-auto mb-5" />

        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
          What are we thinking through today?
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-400">
          Think Deeper. Learn Smarter. Live Wiser.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
          {STARTER_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onSelectPrompt(item.prompt)}
                className="group rounded-2xl border border-white/10 bg-[#2a2a2a]/55 p-3.5 transition-all duration-150 hover:border-white/20 hover:bg-[#2f2f2f] active:scale-[0.99]"
              >
                <div className="mb-1 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-neutral-300 transition-colors group-hover:text-white" />
                  <span className="text-xs font-medium text-neutral-200">{item.title}</span>
                </div>
                <p className="line-clamp-2 text-xs leading-relaxed text-neutral-400 group-hover:text-neutral-300">
                  {item.prompt}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

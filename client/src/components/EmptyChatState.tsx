import { Compass, Lightbulb, Scale, Sparkles, Target } from 'lucide-react';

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
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-lg shadow-black/40">
          <Sparkles className="h-5 w-5 text-indigo-400" />
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          Think Deeper. Learn Smarter. Live Wiser.
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-zinc-400">
          Bring a decision, complex topic, or challenge. We will examine it clearly before jumping
          to action.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
          {STARTER_PROMPTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onSelectPrompt(item.prompt)}
                className="group rounded-2xl border border-zinc-800/80 bg-zinc-900/45 p-4 transition-all duration-150 hover:border-indigo-500/40 hover:bg-zinc-900/80 active:scale-[0.99]"
              >
                <div className="mb-1.5 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-indigo-400 transition-transform duration-150 group-hover:scale-105" />
                  <span className="text-xs font-semibold tracking-wide text-zinc-200">
                    {item.title}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-400 group-hover:text-zinc-300">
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

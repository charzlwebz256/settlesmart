import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

// A short line under a field that carries personal information: what it is used
// for, and that it stays private to the account.
export default function SensitiveNote({ children, className }) {
  return (
    <p className={cn('mt-1 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground', className)}>
      <Lock className="mt-0.5 h-3 w-3 flex-shrink-0" />
      <span>{children}</span>
    </p>
  );
}
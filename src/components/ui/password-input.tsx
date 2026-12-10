import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Visibility is local to each field; passwords remain masked by default. */
export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<React.ComponentProps<typeof Input>, "type">>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    React.useEffect(() => {
      if (props.value === "") setVisible(false);
    }, [props.value]);
    const label = props["aria-label"] ?? props.placeholder ?? "password";
    const action = `${visible ? "Hide" : "Show"} ${label.toLowerCase()}`;
    return (
      <div className="relative w-full">
        <Input
          {...props}
          ref={ref}
          aria-label={label}
          type={visible ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn(className, "pr-12")}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-0 top-1/2 h-11 w-11 -translate-y-1/2 text-muted-foreground"
          aria-label={action}
          title={action}
          aria-pressed={visible}
          disabled={props.disabled}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
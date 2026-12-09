import * as React from "react";

export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
}: {
  value?: T;
  defaultValue: T;
  onChange?: (next: T) => void;
}): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [internal, setInternal] = React.useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const currentRef = React.useRef(current);
  currentRef.current = current;
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  const setValue: React.Dispatch<React.SetStateAction<T>> = React.useCallback(
    (action) => {
      const next =
        typeof action === "function"
          ? (action as (prev: T) => T)(currentRef.current)
          : action;
      if (!isControlled) {
        setInternal(next);
      }
      if (!Object.is(next, currentRef.current)) {
        onChangeRef.current?.(next);
      }
    },
    [isControlled],
  );

  return [current, setValue];
}

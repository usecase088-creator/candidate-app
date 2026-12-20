// React Native Skia needs its native GPU view; Jest has none. The hero (HeroCanvas) draws with Canvas, Fill, Shader,
// Group, Path, Circle and BlurMask: here Canvas is a plain View (testID and props pass through) and the drawing elements are
// host stubs carrying their props, so tests can see what is drawn. Skia.* factories return small placeholders.
import { createElement, type ReactNode } from 'react';
import { View } from 'react-native';

type AnyProps = Record<string, unknown> & { children?: ReactNode };

const stub = (name: string) => {
  const C = ({ children, ...props }: AnyProps) =>
    createElement(View, { ...props, testID: (props.testID as string | undefined) ?? `skia.${name}` }, children);
  C.displayName = `Skia${name}`;
  return C;
};

export const fakeSkiaModule = {
  __esModule: true,
  Canvas: ({ children, ...props }: AnyProps) => createElement(View, props, children),
  Fill: stub('Fill'),
  Shader: stub('Shader'),
  Group: stub('Group'),
  Path: stub('Path'),
  BlurMask: stub('BlurMask'),
  Circle: stub('Circle'),
  Skia: {
    RuntimeEffect: { Make: (source: string) => ({ source }) },
    Path: { MakeFromSVGString: (d: string) => ({ d }) },
  },
};

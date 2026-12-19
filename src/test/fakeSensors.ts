// expo-sensors in Jest: DeviceMotion is reported unavailable unless a test says otherwise (HeroAurora tilt parallax).
type Listener = (event: { rotation: { alpha: number; beta: number; gamma: number } }) => void;

type FakeDeviceMotion = {
  available: boolean;
  listeners: Set<Listener>;
  isAvailableAsync: jest.Mock<Promise<boolean>, []>;
  setUpdateInterval: jest.Mock<void, [number]>;
  addListener: jest.Mock<{ remove: jest.Mock }, [Listener]>;
  emit: (beta: number, gamma: number) => void;
  reset: () => void;
};

export const fakeDeviceMotion: FakeDeviceMotion = {
  available: false,
  listeners: new Set<Listener>(),
  isAvailableAsync: jest.fn(async () => fakeDeviceMotion.available),
  setUpdateInterval: jest.fn(),
  addListener: jest.fn((listener: Listener) => {
    fakeDeviceMotion.listeners.add(listener);
    return { remove: jest.fn(() => fakeDeviceMotion.listeners.delete(listener)) };
  }),
  /** Sends one reading to every listener. */
  emit(beta, gamma) {
    for (const l of fakeDeviceMotion.listeners) l({ rotation: { alpha: 0, beta, gamma } });
  },
  reset() {
    fakeDeviceMotion.available = false;
    fakeDeviceMotion.listeners.clear();
  },
};

export const fakeSensorsModule = { __esModule: true, DeviceMotion: fakeDeviceMotion };

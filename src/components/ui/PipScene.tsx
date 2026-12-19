type Scene = 'planting' | 'reading' | 'cheering' | 'watering' | 'walking' | 'sleeping'
  | 'studying' | 'lantern' | 'rain' | 'trophy' | 'sad_streak' | 'meadow';

export default function PipScene({ scene, className = 'mx-auto w-44' }: { scene: Scene; className?: string }) {
  return <img src={`/pip/${scene}.webp`} alt="" width={588} height={440}
    className={`rounded-2xl ${className}`} />;
}

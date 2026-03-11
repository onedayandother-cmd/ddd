import VideoEditor from './components/VideoEditor';

export default function App() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans">
      <main className="flex-1 flex overflow-hidden">
        <VideoEditor />
      </main>
    </div>
  );
}

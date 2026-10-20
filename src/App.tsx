import { FormEvent, useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, LoaderCircle, Mic, MicOff, Send, Settings2, Volume2, VolumeX, X } from 'lucide-react'
import type { ChatMessage } from './types/rollins'

type Status = 'ready' | 'listening' | 'thinking' | 'speaking'

const starter: ChatMessage = { id: 'welcome', role: 'assistant', text: "I'm Rollins. Ask me anything, or use the controls when you're ready.", timestamp: Date.now() }

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([starter])
  const [input, setInput] = useState('')
  const [status, setStatus] = useState<Status>('ready')
  const [cameraOn, setCameraOn] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [latency, setLatency] = useState<number | null>(null)
  const [error, setError] = useState('')
  const recognition = useRef<any>(null)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), [])

  const speak = (text: string) => {
    if (!voiceOn || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.04
    utterance.onstart = () => setStatus('speaking')
    utterance.onend = () => setStatus('ready')
    utterance.onerror = () => setStatus('ready')
    window.speechSynthesis.speak(utterance)
  }

  const send = async (value = input) => {
    const text = value.trim()
    if (!text || status === 'thinking') return
    setError('')
    setInput('')
    const started = performance.now()
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: 'user', text, timestamp: Date.now() }])
    setStatus('thinking')
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text, history: messages.slice(-8).map(({ role, text: message }) => ({ role, text: message })), provider: 'auto' }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'The assistant is unavailable.')
      const reply = data.reply || 'I am here. Try that again.'
      setLatency(Math.round(performance.now() - started))
      setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: 'assistant', text: reply, timestamp: Date.now(), metadata: { latencyMs: data.latencyMs } }])
      speak(reply)
      if (!voiceOn) setStatus('ready')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connection failed. Check the server and try again.')
      setStatus('ready')
    }
  }

  const toggleMic = () => {
    if (status === 'listening') { recognition.current?.stop(); return }
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!Recognition) { setError('Speech recognition is not supported here. You can still type a message.'); return }
    const instance = new Recognition()
    recognition.current = instance
    instance.lang = 'en-US'
    instance.interimResults = false
    instance.continuous = false
    instance.onstart = () => { setError(''); setStatus('listening') }
    instance.onresult = (event: any) => send(event.results[0][0].transcript)
    instance.onerror = () => { setStatus('ready'); setError('Microphone access was unavailable.') }
    instance.onend = () => setStatus((current) => current === 'listening' ? 'ready' : current)
    instance.start()
  }

  const toggleCamera = async () => {
    if (cameraOn) { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setCameraOn(false); return }
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      stream.current = next
      if (video.current) video.current.srcObject = next
      setCameraOn(true)
      setError('')
    } catch { setError('Camera access was unavailable. It only starts after you press the camera button.') }
  }

  const submit = (event: FormEvent) => { event.preventDefault(); void send() }
  const label = status === 'thinking' ? 'Thinking' : status === 'listening' ? 'Listening' : status === 'speaking' ? 'Speaking' : 'Ready'

  return <main className="app-shell">
    <header className="topbar"><div><p className="eyebrow">ROLLINS / LIVE ASSISTANT</p><h1>Clear thinking, on demand.</h1></div><button className="icon-button" onClick={() => setSettingsOpen(true)} aria-label="Open settings"><Settings2 size={19} /></button></header>
    <section className="hero-panel" aria-label="Assistant status">
      <div className={`orb orb-${status}`}><div className="orb-core" /></div>
      <div className="status-row"><span className={`status-dot status-${status}`} /> <span>{label}</span>{latency && <span className="latency">{latency}ms</span>}</div>
      <p className="hero-copy">{status === 'ready' ? 'Your microphone and camera stay off until you choose to use them.' : status === 'thinking' ? 'Working on the best response.' : status === 'listening' ? 'Speak naturally. I will answer when you finish.' : 'Audio response in progress.'}</p>
    </section>
    <section className="conversation" aria-live="polite">{messages.map((message) => <article className={`message message-${message.role}`} key={message.id}><span className="message-label">{message.role === 'assistant' ? 'ROLLINS' : 'YOU'}</span><p>{message.text}</p></article>)}{error && <p className="error-text">{error}</p>}</section>
    <footer className="composer-wrap"><div className="tool-row"><button className={`tool-button ${status === 'listening' ? 'active' : ''}`} onClick={toggleMic} aria-label={status === 'listening' ? 'Stop listening' : 'Start microphone'}>{status === 'listening' ? <MicOff size={18} /> : <Mic size={18} />}<span>{status === 'listening' ? 'Stop' : 'Talk'}</span></button><button className={`tool-button ${cameraOn ? 'active green' : ''}`} onClick={() => void toggleCamera()} aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'}>{cameraOn ? <CameraOff size={18} /> : <Camera size={18} />}<span>{cameraOn ? 'Camera on' : 'Camera'}</span></button><button className="tool-button" onClick={() => { setVoiceOn((current) => !current); window.speechSynthesis?.cancel() }} aria-label={voiceOn ? 'Mute voice' : 'Enable voice'}>{voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}<span>{voiceOn ? 'Voice on' : 'Muted'}</span></button></div><form className="composer" onSubmit={submit}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask Rollins anything…" aria-label="Message Rollins" disabled={status === 'thinking'} /><button className="send-button" type="submit" disabled={!input.trim() || status === 'thinking'} aria-label="Send message">{status === 'thinking' ? <LoaderCircle className="spin" size={19} /> : <Send size={19} />}</button></form><video ref={video} className={cameraOn ? 'camera-preview' : 'camera-preview hidden'} autoPlay muted playsInline /></footer>
    {settingsOpen && <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}><section className="settings-card" onClick={(event) => event.stopPropagation()}><button className="close-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18} /></button><p className="eyebrow">SYSTEM</p><h2>Private by default</h2><p>Rollins uses the Vercel AI Gateway first, with server-side failover. Camera and microphone are never started automatically.</p><div className="setting-line"><span>Speech output</span><button className="text-toggle" onClick={() => setVoiceOn((current) => !current)}>{voiceOn ? 'Enabled' : 'Disabled'}</button></div></section></div>}
  </main>
}

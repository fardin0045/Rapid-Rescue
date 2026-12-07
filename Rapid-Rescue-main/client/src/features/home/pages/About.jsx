import { Link } from 'react-router-dom';
import { Activity, Ambulance, MapPin, Navigation, PhoneCall, ShieldCheck } from 'lucide-react';
import Brand from '../../../components/layout/Brand';

export default function AboutPage() {
  return <main className="public narrow">
    <Brand/>
    <p className="eyebrow mt-10">ABOUT RAPIDRESCUE</p>
    <h1>Emergency response, made simpler.</h1>
    <p>RapidRescue connects an emergency request to available, approved ambulance drivers and keeps everyone updated as the response progresses.</p>
    <ol className="guide">
      <li><Ambulance size={19}/> Request an ambulance and share your location.</li>
      <li><MapPin size={19}/> Nearby drivers can accept a request.</li>
      <li><Navigation size={19}/> Follow the ambulance's location and road route.</li>
      <li><ShieldCheck size={19}/> The driver confirms a hospital destination and completes the trip.</li>
    </ol>
    <div className="panel">
      <h2>Service status</h2>
      <p>RapidRescue is being prepared for launch. It is not connected to an operational emergency fleet yet. For a real emergency in Bangladesh, call <a href="tel:999">999</a>.</p>
    </div>
    <div className="button-row"><Link to="/" className="button primary">Back to home</Link></div>
  </main>;
}

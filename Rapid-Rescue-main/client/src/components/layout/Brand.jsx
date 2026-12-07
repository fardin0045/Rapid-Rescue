import { Link } from 'react-router-dom';
import { Ambulance } from 'lucide-react';

export default function Brand() {
  return (
    <Link to="/" className="brand" aria-label="RapidRescue home">
      <span className="brand-mark"><Ambulance size={23} strokeWidth={2.4}/></span>
      <span>Rapid<span className="brand-light">Rescue</span><small>AMBULANCE RESPONSE</small></span>
    </Link>
  );
}

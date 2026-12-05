import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleAlert, Clock3 } from 'lucide-react';
import Brand from '../../../components/layout/Brand';

export default function PaymentResult() {
  const [params] = useSearchParams();
  const status = params.get('status');
  const success = status === 'success';
  const cancelled = status === 'cancelled';
  const review = status === 'review';
  const Icon = success ? CheckCircle2 : cancelled ? Clock3 : CircleAlert;
  const title = success ? 'Payment submitted successfully' : cancelled ? 'Payment cancelled' : review ? 'Payment needs review' : 'Payment was not completed';
  const message = success
    ? 'SSLCommerz verified the transaction. Return to your completed trip to view the updated invoice status.'
    : cancelled
      ? 'No payment was collected. You can return to your completed trip and choose a payment method again.'
      : review
        ? 'The gateway reported a successful charge, but this invoice was already paid or the payment attempt was superseded. Do not pay again. Contact RapidRescue support so the extra charge can be reviewed and refunded if required.'
        : 'The gateway did not complete this payment. Return to your completed trip to retry or choose cash.';
  return <main className="min-h-dvh bg-[#F5F9F6] px-4 py-8 sm:py-14"><div className="mx-auto max-w-xl"><Brand/><section className="mt-8 rounded-3xl border border-[#DFEAE2] bg-white p-6 text-center shadow-sm sm:p-9"><span className={`mx-auto grid size-16 place-items-center rounded-2xl ${success ? 'bg-[#E8F7EE] text-[#0B806A]' : 'bg-[#FFF7E8] text-[#A47A32]'}`}><Icon size={30}/></span><h1 className="!mb-2 !mt-5 !text-2xl !font-extrabold !text-[#173A31]">{title}</h1><p className="!mb-6 !text-sm !leading-relaxed !text-[#718278]">{message}</p><Link to="/reporter/history" className="!inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0B7461] px-5 py-3 !font-bold !text-white hover:!bg-[#095947]">Return to my requests</Link></section></div></main>;
}

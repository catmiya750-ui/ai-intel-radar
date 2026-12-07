import Tooltip from './ui/Tooltip';

export default function InfoTooltip({ text, label = 'What is this?' }) {
  return <Tooltip text={text} label={label} />;
}

import { useState } from 'react';
import Icon from './Icon.jsx';

/**
 * Password field with a show/hide button. Hidden by default.
 * While visible, phone autocorrect/capitalisation is switched off so what you see is what is sent.
 */
export default function PasswordInput({ id, ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="pw">
      <input id={id} type={shown ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} />
      <button type="button" className="pw-toggle" onClick={() => setShown((s) => !s)}
        aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} title={shown ? 'Hide password' : 'Show password'}>
        <Icon name={shown ? 'eyeoff' : 'eye'} size={20} />
      </button>
    </div>
  );
}

/**======> Reference By Comment <======
 * ===> 01 - Imports
 * ===> 02 - Axiom-Styled Controls
 */

import type {
  ComponentPropsWithRef,
  InputHTMLAttributes,
  MouseEvent,
  TextareaHTMLAttributes,
} from 'react'
import { Button as SdkButton } from '@ui-sdk/react/button'
import { Checkbox as SdkCheckbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Input as SdkInput } from '@ui-sdk/react/input'
import { Textarea as SdkTextarea } from '@ui-sdk/react/textarea'
import { Toggle as SdkToggle } from '@ui-sdk/react/toggle'

//=====> Axiom-Styled Controls <=====//

export function ActionButton({ onClick, type = 'button', ...props }: ComponentPropsWithRef<'button'>) {
  return (
    <SdkButton
      data-axiom-control=""
      type={type}
      onClick={onClick && ((event) => {
        onClick(event as MouseEvent<HTMLButtonElement>)
      })}
      {...props}
    />
  )
}

type TextControlProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onSelect'> &
  Pick<ComponentPropsWithRef<'input'>, 'ref'>

export function TextControl({ value, defaultValue, autoFocus, ...props }: TextControlProps) {
  return (
    <SdkInput
      data-axiom-control=""
      data-axiom-autofocus={autoFocus ? "" : undefined}
      autoFocus={autoFocus}
      value={value === undefined ? undefined : String(value)}
      defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
      {...props}
    />
  )
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onSelect' | 'onSubmit'> &
  Pick<ComponentPropsWithRef<'textarea'>, 'ref'>

export function Textarea({ value, defaultValue, ...props }: TextareaProps) {
  return (
    <SdkTextarea
      data-axiom-control=""
      value={value === undefined ? undefined : String(value)}
      defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
      {...props}
    />
  )
}

export function Checkbox({
  onCheckedChange,
  ...props
}: Omit<ComponentPropsWithRef<typeof SdkCheckbox>, 'children' | 'onCheckedChange'> & {
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <SdkCheckbox
      {...props}
      onCheckedChange={(checked) => onCheckedChange(checked === true)}
    >
      <CheckboxIndicator />
    </SdkCheckbox>
  )
}


export function ToggleButton(props: Omit<ComponentPropsWithRef<typeof SdkToggle>, 'onClick'>) {
  return <SdkToggle data-axiom-control="" {...props} />
}

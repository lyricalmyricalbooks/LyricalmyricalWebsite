// "Add it to Instagram": the four steps, as Instagram worked on 25 December 2026.
import { copyText } from "../clipboard";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";

export function InstagramSteps({ open, onClose, address, isOn }: { open: boolean; onClose: () => void; address: string; isOn: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} title="Add the link in Instagram" footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
      <ol className="lkp-steps">
        <li><div><b>Copy your link.</b><span className="lkp-take"><span className="lkp-address">{address.replace("https://", "")}</span><SecondaryButton size="sm" onClick={() => { void copyText(address, "Link"); }}>Copy link</SecondaryButton></span></div></li>
        <li><div><b>Open Instagram on your phone.</b> Go to your profile and tap <b>Edit profile</b>, then <b>Links</b>.</div></li>
        <li><div>Tap <b>Add external link</b> (<b>Add link</b> on Android), paste your link and give it a title.</div></li>
        <li><div>Tap <b>Done</b>, then open your profile and tap the link once to try it.</div></li>
      </ol>
      <p className="lkp-quiet">Instagram only lets you add links on a phone.{!isOn && " Your page is still off, so for now the link opens your home page."}</p>
    </Dialog>
  );
}

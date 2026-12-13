"use client"

export function ContactMethod({
  contactMethod,
  setContactMethod,
}: {
  contactMethod: string
  setContactMethod: (value: string) => void
}) {
  return (
    <label>
      What should people share with you?
      <select
        className="block h-10 w-full rounded-md border bg-background px-3"
        value={contactMethod}
        onChange={(e) => setContactMethod(e.target.value)}
      >
        <option value="email">Email address</option>
        <option value="phone">Mobile number</option>
        <option value="none">Just their interest</option>
      </select>
      <span className="block text-sm font-normal text-muted-foreground">
        See who wants to use it, buy it or join the waitlist. Store email alerts
        are optional and separate.
      </span>
    </label>
  )
}

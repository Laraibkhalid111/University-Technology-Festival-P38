# University Technology Festival | P38 Task 1

Source: CSC336_Task_1_P38_Revised (1).pdf. Full extracted text in page order. Only layout and whitespace are normalized.

## Page 1 

CSC336 / WEB TECHNOLOGIES TERMINAL EXAM 

University Technology Festival 

P38 / TASK 1 OF 5 • Festival launch / 24-hour deadline 

Build and deploy a MERN application for a three-day university technology festival. Visitors must be able to discover events, participants must manage their accounts, and organizers must publish a valid program under the assigned festival policy. 

Public navigation 01 Home — Display the festival title, dates, profile ID, current festival time and total published events. Show the next three registration deadlines with event links. Include Browse Events, Register and Sign In. 

02 Events — Provide title search, format and state filters, sorting, a result count, pagination and Clear Filters. Show the event code, title, format, fee, closing time and state on each result. 

03 Event Details — Open a selected event from Home or Events. Display all public event fields, the organizer’s name and the current registration state. 

04 Sign In and 05 Register — Support sign-in by email and password. Public registration creates participants only. Collect name, email, password, university and academic division A, B or C. 

Role-specific navigation 06 Participant Dashboard and 07 My Profile — Display open events and personal details. Allow changes to name and university only. 

08 Organizer Dashboard and 09 Manage Events — Show counts of owned events by state, including drafts. Search owned events by title or code. Create, edit, publish and unpublish events subject to the assigned rules. 

10 Admin Dashboard and 11 Users — Configure the festival and its clock. Show account totals by role and festival-wide event totals by state. Create organizer and judge accounts. Search by name or email and filter by role. Judges can sign in and view their account identity. 

Navigation requirements Provide 11 distinct, directly accessible views. Preserve the current view on refresh. Include Home and Events in every menu, role-specific destinations after sign-in, and Sign Out. All actions must work on desktop and mobile. A judge has no organizer or administrator privileges. 

UNIVERSITY TECHNOLOGY FESTIVAL / INDIVIDUAL MERN CHALLENGE P38 • 1 / 3 

## Page 2 

CSC336 / WEB TECHNOLOGIES TERMINAL EXAM 

Festival operating rules 

P38 / TASK 1 OF 5 • Maximum capacity 22 entries / Maximum fee PKR 7,000 per entry 

01 Calendar and clock The administrator sets the festival title, first date and initial festival clock. The festival spans three consecutive calendar days. The stored clock advances only when the administrator selects a later date and time. Use Pakistan time with one-minute precision throughout. 

Opening must precede closing. Closing must be strictly before 00:00 on the first festival date. Reject changes that invalidate existing events. The first publication permanently locks the festival dates. All dashboards must show the stored clock. 

02 Event records Each event requires a unique immutable code, nonblank title and description, format, capacity, entry fee, opening and closing times. Codes contain only uppercase English letters and digits. Formats are Workshop and Competition. Capacity ranges from 1 to 22 whole entries. Fees range from PKR 0 to 7,000 in whole rupees. One entry represents a workshop attendee or a competition team. 

An organizer owns each event they create. New records are drafts. Only the owner may edit, publish or unpublish. Drafts are visible only to their owner and the administrator. Publication and unpublication are permitted only before opening. After a published event opens, only title and description remain editable. Drafts may be rescheduled. 

03 Assigned publication constraint Among published workshops with the same organizer, at most two registration windows may be open at any one instant. The restriction applies across the full calendar, including future windows. The other format is exempt. 

Reject any publication or edit that would violate the restriction. An unpublished event immediately releases its place. Windows that meet exactly at a closing time do not overlap. Rejected changes must preserve the previously published record and all counts. 

04 State transitions A published event is Upcoming before opening, Open from the opening instant until immediately before closing, and Closed from the closing instant onward. A single clock advance may cross multiple boundaries. All public listings, details and dashboard totals must agree after refresh. 

UNIVERSITY TECHNOLOGY FESTIVAL / INDIVIDUAL MERN CHALLENGE P38 • 2 / 3 

## Page 3 

CSC336 / WEB TECHNOLOGIES TERMINAL EXAM 

Discovery and live submission 

P38 / TASK 1 OF 5 • Default catalog order / Open / Closed / Upcoming 

01 Catalog and landing page Default results follow the state order above. Within each state sort by earliest closing time. Break equal closing times by event code in ascending alphabetical order. Compare codes as text. Home shows up to three published events closing strictly after the festival clock, earliest first, with the same code tie rule. 

Search is a case-insensitive substring match after trimming the search text. Apply search, format and state together. An explicit fee or closing-time sort in either direction replaces state grouping. Break equal values using the assigned code order. 

Display six results per page. Show the total matching count before pagination. Changing any filter or sort returns to page one. Clear Filters restores the full default catalog. Show an empty state when there are no matches. 

02 Access and interaction Email addresses are unique across roles after trimming and ignoring case. Reject unauthorized actions, including direct access to restricted records. Show the reason for a rejected action without changing stored data. Sign-out ends access to restricted views. 

Use the screen names on page 1 for headings. Label fields with their stated names. Use Register, Sign In, Sign Out, Create Event, Save, Publish, Unpublish, Create User and Advance Clock for the corresponding actions. Identify event records by their codes. 

03 Submission within 24 hours of release Host the complete application over HTTPS. Test from a fresh browser. Provide a configured festival, two organizers and at least seven published events covering both formats and all three states. Set the clock at least seven days before the festival. 

Push the deployed version to main in your private GitHub repository. Privately submit the live URL, repository URL, commit ID and dedicated test access for the administrator and both organizers by the 24-hour cutoff. Keep passwords and database credentials out of GitHub. 

UNIVERSITY TECHNOLOGY FESTIVAL / INDIVIDUAL MERN CHALLENGE P38 • 3 / 3 


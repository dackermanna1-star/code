// Mikhail Kessler, Associate Professor. HTML 2.0 (RFC 1866). No tables, no colors, no apologies.
import { db, esc } from '../../net/server.js';
const UPD = { '/': 'November 12, 2004', why: 'January 9, 1995', idle: 'March 3, 1999', printer: 'November 17, 2004', pubs: 'May 20, 2004' };
function page(title, body, mod = 'August 27, 2004') {
  const make = n => `<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML 2.0//EN">
<HTML>
<HEAD>
<TITLE>${title}</TITLE>
</HEAD>
<BODY>
${body}
<HR>
<ADDRESS>
M. Kessler, 412 Wexler Hall. mkessler@cs.northfield-state.edu<BR>
Last modified ${mod}. This page is ${n.toLocaleString('en-US')} bytes long. At 28,800 bits per second it arrives in ${(n * 10 / 28800).toFixed(1)} seconds.
</ADDRESS>
</BODY>
</HTML>`;
  let n = make(1000).length; n = make(n).length; return make(n);
}
const UP = '<P>\n<A HREF="index.html">Kessler</A> | <A HREF="cs340.html">CS 340</A>\n';
const sub = (t, b, m) => page(t, b + UP, m);

const HW = [
  ['hw1', 'Assignment 1: A Shell', 'September 17', `<P>
Write a command interpreter in C. It must read a line, divide it into words, start the program named by the first word, and wait for that program to finish. Then it must do this again.
<P>
You may not use system(). Every year someone uses system(). It is four lines long and it receives four points.
<H3>Required</H3>
<OL>
<LI>fork, exec and wait, used correctly, in that order.
<LI>A trailing ampersand runs the program in the background.
<LI>cd works. Think about why cd cannot be a separate program. Write the reason in a comment. This comment is worth ten points and is the actual assignment.
<LI>Your shell must survive an empty line, a very long line, and a cat.
</OL>
<P>
The fourth requirement is from 1997, when a student demonstrated her shell to me in my office by telephone and her cat participated. I have since tested all submissions by placing my forearm on the keyboard.`],
  ['hw2', 'Assignment 2: Two Philosophers', 'October 1', `<P>
The usual problem has five philosophers. I have found that students learn the solution for five philosophers without learning why it is a solution. In this assignment there are two philosophers and two forks.
<OL>
<LI>Write the program so that it deadlocks. Demonstrate the deadlock. Explain it to me in one sentence.
<LI>Change as little as possible so that it does not deadlock. Explain that in one sentence.
<LI>How many sentences did you actually use? Write the number.
</OL>
<P>
Most students find step 1 harder than step 2. The deadlock will not appear while you are watching. This is not superstition. It is scheduling.`],
  ['hw3', 'Assignment 3: A Memory Allocator', 'October 22', `<P>
Implement malloc and free over a single array of one megabyte. Coalesce adjacent free blocks. I will run your allocator under a program that requests and releases blocks in sizes taken from the lengths of the words in <I>The Overcoat</I>, in order, because I needed a list of integers and it was on the desk.
<P>
Report the largest block available at the end. My own allocator has 611,204 bytes. Three students have beaten it. Their names are on the whiteboard in 412. One is a dentist now.`],
  ['hw4', 'Assignment 4: A Scheduler', 'November 12', `<P>
You are given a simulated machine with one processor and forty jobs. Write a scheduling policy. Your grade is computed from the average waiting time and also from the longest waiting time of any single job.
<P>
Students optimize the average and are then surprised. Somewhere in their schedule there is a job that waited until Thursday. Look at the job. It did nothing wrong. It was simply long.
<P>
<B>Note, November 14.</B> There is an error in the trace file. Job 17 requests negative two seconds of processor time. I have left it in. Say what your scheduler did with it.`],
  ['hw5', 'Assignment 5: A File System', 'December 8', `<P>
Implement a file system inside a single ordinary file of eight megabytes. It must support create, read, write, delete and list. It must be possible for me to kill your program at a moment I choose and then mount the file system again without losing anything that was reported as saved.
<P>
I will choose the worst moment. I have had practice.
<P>
Do not begin this on December 6.`],
];
const assignment = ([id, t, due, b]) => sub(t, `<H1>${t}</H1>\n<P>\nDue ${due}, 2004, at the beginning of class. Late work is not accepted. See the <A HREF="faq.html#late">FAQ</A> regarding the word "late".\n${b}`);

const visits = db('kessler');
const pages = {
  '/': () => page('Mikhail Kessler', `<H1>Mikhail Kessler</H1>
<P>
Associate Professor of Computer Science<BR>
Northfield State University<BR>
412 Wexler Hall
<P>
Office hours are posted <A HREF="hours.html">here</A> and on my door. If they disagree, the door is correct.

<H2>Teaching</H2>
<UL>
<LI><A HREF="cs340.html">CS 340, Operating Systems</A>. Fall 2004. Monday, Wednesday, Friday, 8:00 a.m.
<LI><A HREF="cs101.html">CS 101, Introduction to Computing</A>. Last taught in 1998. The page remains because the university telephone directory gives its address.
<LI><A HREF="faq.html">Questions students ask</A>. Please read this before writing to me. I will know if you have not.
</UL>

<H2>Research</H2>
<UL>
<LI><A HREF="publications.html">Publications</A>
<LI>I study what computers do when they are waiting. This is most of what they do.
</UL>

<H2>Other</H2>
<UL>
<LI><A HREF="why.html">Why this page looks like this</A>
<LI><A HREF="printer.html">Correspondence with the fourth floor printer, 1996 to present</A>
<LI><A HREF="links.html">Links I have found useful</A>
</UL>

<H2>News</H2>
<UL>
<LI>November 12, 2004. The midterm has been graded. The distribution is <A HREF="grades.html">here</A>.
<LI>September 8, 2003. The department web committee has asked me to adopt the new template. I am considering it.
<LI>September 4, 2001. The department web committee has asked me to adopt the new template. I am considering it.
<LI>September 9, 1998. The department web committee has been formed.
</UL>`, UPD['/']),
  '/why.html': () => sub('Why this page looks like this', `<H1>Why this page looks like this</H1>
<P>
I am asked this about twice each semester, and once by a dean.
<P>
A web page is a document. HTML describes the structure of the document: this is a heading, this is a list, this is where a paragraph begins. It does not describe the appearance of the document, because the author does not know what the reader is holding. The reader may have a large screen, a small screen, a printer, or a machine that reads aloud. The browser knows. The browser decides. This is called separation of policy and mechanism and we spend all of October on it.
<P>
This page conforms to RFC 1866, which is the specification of HTML 2.0. I wrote the page in January 1995 and it has worked in every browser since then without modification. In the same period the department home page has been redesigned six times. On three of those occasions it stopped working.
<H2>Specific questions</H2>
<DL>
<DT>Why is it grey?
<DD>I did not choose grey. I did not choose anything. Grey is what remains when nobody chooses. If you would like it to be another color, your browser has a preference for that, and then every page in the world that has manners will be that color.
<DT>Why are there no pictures?
<DD>There is one picture. It is on the <A HREF="printer.html">printer</A> page and it is evidence.
<DT>Why is the text so wide?
<DD>Your window is wide. Make your window narrower. The text will follow you. Try this on another page and see whether it has the same courtesy.
<DT>Did you make this in Notepad?
<DD>I made it in ed.
<DT>Would you let a student redesign it as a class project?
<DD>A student asked this in 2000. He made a version with a rotating globe. It was a very smooth globe. I asked him what the globe was for. He is an excellent engineer today and I believe that question is part of the reason.
</DL>`, UPD.why),
  '/cs340.html': () => sub('CS 340, Operating Systems', `<H1>CS 340, Operating Systems</H1>
<P>
Fall 2004. Monday, Wednesday, Friday, 8:00 to 8:50 a.m. 108 Wexler Hall.
<P>
<B>Prerequisite:</B> CS 220 with a grade of C or better, and a willingness to be wrong in front of a compiler.
<UL>
<LI><A HREF="syllabus.html">Syllabus and grading</A>
<LI><A HREF="lectures.html">Lectures, by week</A>
<LI><A HREF="assignments.html">Assignments</A>
<LI><A HREF="midterm.html">Last year's midterm, without answers</A>
<LI><A HREF="grades.html">This year's midterm, distribution</A>
<LI><A HREF="hours.html">Office hours</A>
<LI><A HREF="faq.html">FAQ</A>
</UL>
<H2>Announcements</H2>
<DL>
<DT>November 17
<DD>Class will be held on Wednesday November 24, the day before Thanksgiving. Several students have told me that their flights leave Tuesday. I hope they have a pleasant flight.
<DT>November 16
<DD>Attendance at this morning's lecture was four. I am told a video game was released. I lectured to the four. It was the best lecture on paging I have given in some years and it will not be repeated.
<DT>October 20
<DD>The gentleman who sleeps in the third row may continue, but he must not do it on the aisle. Someone tripped.
<DT>September 1
<DD>The textbook is out of stock at the campus store. This is an opportunity to learn about queueing.
</DL>`, 'November 17, 2004'),
  '/syllabus.html': () => sub('CS 340 Syllabus', `<H1>CS 340 Syllabus</H1>
<H2>What the course is about</H2>
<P>
An operating system is a program that lets other programs believe they are alone. We will study how this is arranged, and what happens when they find out.
<H2>Grading</H2>
<PRE>
  Assignments (5)            50
  Midterm examination        20
  Final examination          25
  Coming to class             5
                            ---
                            100
</PRE>
<P>
There is no curve. A curve is a claim about a population, and there are thirty-one of you.
<H2>Attendance</H2>
<P>
I do not take attendance. I have a good memory.
<H2>Academic honesty</H2>
<P>
You may discuss the assignments with anyone. You may not look at anyone's code. In 2002 two students submitted identical programs, including a comment which read "I do not know why this line is here but it breaks without it." They were from two different sections and had never met. Both had copied it from the same web page, which was mine.
<P>
I changed the policy and also the page.
<H2>Laptops</H2>
<P>
You may bring a laptop if you can use it without the rest of us hearing about it.
<H2>Final examination</H2>
<P>
Wednesday, December 15, 2004, 8:00 a.m., 108 Wexler. The registrar assigns the time. I did ask.`),
  '/lectures.html': () => sub('CS 340 Lectures', `<H1>CS 340 Lectures, by week</H1>
<PRE>
  Week  Begins    Subject                                     Reading
  ----  ------    ------------------------------------------  -------
    1   Aug 30    What is a process                           Ch. 1-2
    2   Sep  6    fork. (No class Monday.)                    Ch. 3
    3   Sep 13    Signals, and how to ignore them             Ch. 4
    4   Sep 20    Threads. Races.                             Ch. 5
    5   Sep 27    Races, continued. Finished early.           Ch. 5
    6   Oct  4    Deadlock                                    Ch. 7
    7   Oct 11    Deadlock                                    Ch. 7
    8   Oct 18    Scheduling                                  Ch. 6
    9   Oct 25    The idle process                            <A HREF="idle.html">notes</A>
   10   Nov  1    Midterm. Memory.                            Ch. 8
   11   Nov  8    Paging                                      Ch. 9
   12   Nov 15    Thrashing. Demonstration if the
                  machine in 108 cooperates.                  Ch. 9
   13   Nov 22    File systems. Yes, Wednesday also.          Ch. 10-11
   14   Nov 29    Crashes, and what to write down first       Ch. 11
   15   Dec  6    Security. Review.                           Ch. 14
</PRE>
<P>
Students ask whether the slides are available. There are no slides. There is a blackboard, and there is you.`, 'October 29, 2004'),
  '/assignments.html': () => sub('CS 340 Assignments', `<H1>CS 340 Assignments</H1>
<UL>
${HW.map(h => `<LI><A HREF="${h[0]}.html">${h[1]}</A>. Due ${h[2]}.`).join('\n')}
</UL>
<P>
Submit your program on paper and by electronic mail. I grade the paper. I run the mail. If they are different programs we will have a conversation.
<P>
If the <A HREF="printer.html">printer</A> on the fourth floor is not working, this is a known condition of the universe and not an excuse. There is a printer in the library. It is a happy printer.`),
  '/midterm.html': () => sub('CS 340 Midterm, Fall 2003', `<H1>CS 340 Midterm Examination, Fall 2003</H1>
<P>
Fifty minutes. Closed book. Answers are not posted. Students come to my office to ask for the answers and then we find out that they know them.
<OL>
<LI>(20 points) Define deadlock. Give one example that is not about forks.
<LI>(20 points) The printer on the fourth floor of Wexler Hall has one paper tray and two students. Each student holds something the other one needs. Describe the situation precisely. Propose a remedy that does not involve Facilities.
<LI>(20 points) A process is in the state "waiting" for nine hours. Is this an error? Defend both answers.
<LI>(20 points) Draw the process tree after the following program runs. Use a second sheet of paper. You will need it.
<PRE>
        main() { fork(); fork(); if (fork()) fork(); pause(); }
</PRE>
<LI>(15 points) Why can the operating system not simply ask each program how long it will take?
<LI>(5 points) What did you expect to be asked that was not asked? Answer that.
</OL>
<P>
The average on question 6 was 4.9. It is the only question on which the class has ever improved.`, 'November 3, 2003'),
  '/grades.html': () => sub('CS 340 Midterm Distribution, Fall 2004', `<H1>CS 340 Midterm, Fall 2004</H1>
<PRE>
  90-100   ****                     4
  80- 89   *******                  7
  70- 79   ********                 8
  60- 69   ******                   6
  50- 59   ***                      3
  40- 49   **                       2
  30- 39                            0
  20- 29   *                        1

  n = 31     median = 74     high = 98
</PRE>
<P>
The student with 98 lost two points for writing "obviously".
<P>
To the student with 23: come and see me. You answered questions 1 through 3 as if they were questions 4 through 6. I have checked, and as answers to those questions they are quite good. We will work something out.`, UPD['/']),
  '/hours.html': () => { const n = visits.update('door', x => x + 1, 0); return sub('Office Hours', `<H1>Office Hours</H1>
<PRE>
  Monday       9:00 - 11:00
  Wednesday    9:00 - 10:00
  Friday       by appointment, which you may make by arriving
</PRE>
<P>
412 Wexler Hall is at the end of the corridor. The light switch in the corridor is on a timer. You have ninety seconds. Students who stop to read the bulletin board finish the journey in the dark.
<P>
You do not need an excuse to come to office hours. Most people who come have a question about something else, and it takes eleven minutes to arrive at it. I have allowed for the eleven minutes.
<P>
There is a chair with a broken arm and a chair without. Take the good one. I know which one is which and so, now, do you.${n > 2 ? `
<P>
This page has been requested from your computer ${n} times. The office is open. It is a real office. You may simply come in.` : ''}`); },
  '/faq.html': () => sub('Questions Students Ask', `<H1>Questions Students Ask</H1>
<DL>
<DT><A NAME="late">Can I have an extension?</A>
<DD>There are two kinds of extension. The kind you ask for before the deadline, and the kind you ask for after. I grant the first kind when there is a reason. I do not understand the second kind. It is a request about the past.
<DT>Will this be on the exam?
<DD>It will now.
<DT>My program works on my machine.
<DD>I am glad. Please bring your machine.
<DT>My program worked yesterday.
<DD>It did not work yesterday. Yesterday you did not know.
<DT>Did I miss anything important on Monday?
<DD>I have thought about this question for twenty-two years. There is no answer to it that is both polite and true.
<DT>Is it okay to call you Mikhail?
<DD>It is my name.
<DT>How do you pronounce it?
<DD>Not like that, but I answer.
<DT>My grandmother has died.
<DD>I am sorry. Go home. Write to me when you are back and we will arrange everything. I do not check, and I would rather be deceived occasionally than be the other kind of man.
<DT>I have sent you three e-mails.
<DD>I received them. They were sent between 2:10 a.m. and 2:25 a.m., and each one contained the answer to the one before it.
<DT>Is a CS degree still worth it after the crash?
<DD>In 1999 I had 140 students in this course and perhaps thirty of them liked it. Today I have thirty-one. I notice no difference.
<DT>What language should I learn?
<DD>C, and then whichever one your friends are using, and after that Russian.
<DT>I found a mistake on your web page.
<DD>In 1996 a student named Theresa Blum found one. It was a missing &lt;/UL&gt;. If you find another you will join her.
<DT>Can you tell me a joke?
<DD>UDP.
<DT>I don't get it.
<DD>I did not check whether you would.
</DL>`, 'September 30, 2004'),
  '/publications.html': () => sub('Publications', `<H1>Publications</H1>
<P>
A selection. The remainder are longer.
<OL>
<LI>M. Kessler. On the Cost of Doing Nothing. <I>Operating Systems Letters</I> 11(3), 1986.
<LI>M. Kessler and R. Aldous. Measuring Idle Time Without Disturbing It. <I>Proc. Midwest Symposium on Computer Measurement</I>, 1989.
<LI>M. Kessler. Measuring Idle Time Without Disturbing It: A Correction. <I>Proc. Midwest Symposium on Computer Measurement</I>, 1990.
<LI>R. Aldous. Measuring Idle Time Without Disturbing It: A Reply to Kessler. 1991.
<LI>M. Kessler. Starvation in a Three-Elevator Building. <I>J. Applied Queueing</I> 4(1), 1993. The building is Wexler Hall. It now has two elevators.
<LI>M. Kessler. Fairness Is Not an Average. <I>Operating Systems Letters</I> 21(2), 1996.
<LI>M. Kessler and R. Aldous. Measuring Idle Time. <I>Computing Practice</I> 9, 2001. Professor Aldous and I had dinner.
<LI>M. Kessler. Nine Years of Printer Logs. Technical report NSU-CS-04-07, 2004. Forty-one pages. <A HREF="printer.html">Abridged</A>.
</OL>
<H2>Unrefereed</H2>
<OL>
<LI>M. Kessler. <A HREF="idle.html">The Idle Process</A>. Lecture notes, week 9. Not submitted anywhere.
</OL>`, UPD.pubs),
  '/idle.html': () => page('The Idle Process', `<H1>The Idle Process</H1>
<P>
<I>Notes for the lecture in week nine. I read these aloud because once I tried to do it from memory.</I>
<P>
Every operating system must answer the following question: what does the machine do when there is nothing to do?
<P>
It cannot stop. A processor does not know how to stop. From the moment it has power it fetches an instruction, and obeys it, and fetches the next one. So when every program is waiting for something, for a key to be pressed, for a disk to turn, for a letter to come from another computer, we must still give the processor something to obey. We give it the idle process. In its oldest form it is one instruction long. It is a jump to itself.
<PRE>
        idle:   jmp idle
</PRE>
<P>
The idle process has the lowest priority in the system. It runs only when nobody else wants to. It owns nothing. It never finishes, and no one waits for its result, because it has no result. In the process table of your machine it is often number zero. It was there first.
<P>
Students laugh at this program. I also laughed. Then I will tell them about my father.
<P>
My father was night watchman at a piano factory on the Vyborg side, in a city that has since changed its name back. He had the position for nineteen years. In nineteen years nobody tried to steal a piano. He walked through the building each hour with a key on a chain, and at six stations he put the key into a clock, and the clock made a mark on a paper disk to say that he had been there. In the morning the foreman took the paper disk and put it in a drawer.
<P>
When I was fourteen I asked him, with the cruelty of someone who has just learned algebra, what was the purpose of his job. He thought about it. He did not take offense. He said: "In the day they make pianos. At night somebody has to be in the building with them."
<P>
I said that the pianos did not know the difference.
<P>
He said, "No. But the people who go home know it."
<P>
You will measure idle time in this course. You will draw a chart, and the idle time will be the white part of the chart, and you will be tempted to think of it as waste. Your employer will certainly think of it this way. I want you to remember that a machine with no idle time is a machine that cannot answer you. When you touch a key at three in the morning and the letter appears at once, it is because something was awake, doing nothing, on your behalf.
<P>
Modern processors have an instruction called HLT. The idle process no longer runs in a circle. It sits down in the dark and waits for an interrupt, and it uses almost no electricity. This is a real improvement and we will study it on Wednesday.
<P>
I have one of the paper disks. It is from the night of March 3, 1961. There are six marks on it for every hour, all in their places, and nothing happened.
<P>
<A HREF="lectures.html">Lectures</A>`, UPD.idle),
  '/printer.html': () => sub('Correspondence with the Fourth Floor Printer', `<H1>Correspondence with the Fourth Floor Printer, 1996 to Present</H1>
<P>
The printer is a large one. It is in the alcove by the stairs, asset number 4-0117. My side of this correspondence was printed, when possible, and taped to the wall above it. The printer's side is copied from its display, which has two lines of sixteen characters. I have not altered anything.
<PRE>
<B>September 12, 1996</B>
  KESSLER:  This printer is for the use of the department.
            Please do not print recipes on it.
  PRINTER:  TONER LOW

<B>September 13, 1996</B>
  KESSLER:  The notice above is directed to persons, not to
            the printer.
  PRINTER:  TONER LOW

<B>February 3, 1997</B>
  KESSLER:  Toner has been replaced. Thank you for your
            patience.
  PRINTER:  TONER LOW

<B>October 20, 1998</B>
  KESSLER:  To whom it may concern. I sent one page. I have
            received 212 pages, each with one character. In
            order they are my page.
  PRINTER:  READY

<B>March 15, 1999</B>
  PRINTER:  LOAD A4
  KESSLER:  There is no A4 paper in this building. There is no
            A4 paper in this state.
  PRINTER:  LOAD A4

<B>March 29, 1999</B>
  KESSLER:  I have bought a ream of A4 in Toronto at my own
            expense and carried it in my luggage.
  PRINTER:  LOAD LETTER

<B>January 3, 2000</B>
  KESSLER:  Every other device in the building has survived.
  PRINTER:  JAN 03 1900
  KESSLER:  I see.

<B>November 7, 2001</B>
  KESSLER:  Attached is the output from this morning.
</PRE>
<IMG SRC="printer.gif" ALT="[A page of a midterm examination. After the words 'The printer on the fourth floor' the remainder is illegible.]">
<PRE>
  PRINTER:  PAPER JAM?
  KESSLER:  Is this a question?

<B>May 6, 2002</B>
  KESSLER:  Someone has written "it's only a printer Mike" on
            the notice of November 7. It is not only a printer.
            It is the only printer.

<B>August 19, 2002</B>
  PRINTER:  DOOR OPEN
  KESSLER:  All doors are closed. I have closed them in the
            order given in the manual, and then in the other
            order. I have closed the door to the stairs.
  PRINTER:  READY

<B>December 11, 2003</B>
  KESSLER:  Final examinations were printed without incident.
            Thirty-four copies, both sides, stapled.
            I do not know what you want.
  PRINTER:  READY

<B>October 4, 2004</B>
  FACILITIES:  This unit is scheduled for replacement over the
               winter break. It is past its service life.
  KESSLER:     To Facilities. I would like to be consulted.
  PRINTER:     TONER LOW

<B>November 17, 2004</B>
  KESSLER:     To Facilities, second notice. I have submitted
               form 88-C. Under "reason for retention" I wrote
               that it is not the worst one.
  PRINTER:     ENERGY SAVE
</PRE>`, UPD.printer),
  '/cs101.html': () => sub('CS 101, Introduction to Computing', `<H1>CS 101, Introduction to Computing</H1>
<P>
I last taught this course in the spring of 1998. It is now taught by other people, in a different language, with a different book, in a building with carpet.
<P>
I leave here the one page of notes that former students still write to me about.
<OL>
<LI>The computer did what you said. Read what you said.
<LI>Change one thing at a time.
<LI>When you find the mistake you will feel stupid. This is what finding it feels like. It is the same feeling every time, for everyone, for forty years, and after it the program works.
<LI>Save your work. Now. I will wait.
</OL>`, 'May 11, 1998'),
  '/links.html': () => sub('Links I Have Found Useful', `<H1>Links I Have Found Useful</H1>
<DL>
<DT><A HREF="http://www.rayswebworkshop.com/">Ray's Web Workshop</A>
<DD>A retired postal employee in Canada explains HTML. I have checked every statement about HTML on this site and they are all correct. I cannot say this about the textbook we use. I wrote to him to tell him so, and he sent me an award. It is a picture of a ribbon. I have filed it.
<DT><A HREF="http://www.geoplots.com/MuseumMile/Annex/88/">The Lost Glove Archive</A>
<DD>A catalogue of single gloves. The accession numbers are assigned properly and the records are complete. This is rarer than you think.
<DT><A HREF="http://www.dailybench.org/">The Daily Bench</A>
<DD>One process, one resource, no contention.
<DT><A HREF="http://www.dxshack.org/">Walt's DX Shack</A>
<DD>For the time signals. My watch and Mr. Pruitt agree. The two clocks in Wexler Hall do not agree with us or with each other.
<DT><A HREF="http://www.pigeonsearch.com/">Pigeon</A>
<DD>A search engine. The home page is small and does one thing.
<DT><A HREF="http://forums.hardreset.org/">HardReset Forums</A>
<DD>My students ask their homework questions here at night. I read the answers in the morning. Somebody called Captain_Quark is unusually good. I would like to hire him.
<DT><A HREF="http://www.lunarhollow.org/">THE MOON IS HOLLOW</A>
<DD>I assign this in week one. Students are asked to find the first sentence that does not follow from the previous sentence. It is not where they expect. The early part is quite carefully argued.
<DT><A HREF="http://www.thedancingpotato.com/">The Dancing Potato</A>
<DD>Recommended by a student for its use of double buffering. It is as described.
</DL>`, 'November 5, 2004'),
};
for (const h of HW) pages[`/${h[0]}.html`] = () => assignment(h);

export default {
  assets: 'assets/sites/kessler', pages,
  // The page specifies no background. Browsers of its generation supplied this one.
  mount(doc) { doc.documentElement.style.background = doc.body.style.background = '#c0c0c0'; },
  notFound: req => page('Not Found', `<H1>Not Found</H1>
<P>
There is no file named <CODE>${esc(req.path)}</CODE> here. I do not move files. Nothing on this page has changed its address since January 1995. Therefore the address was typed incorrectly, or the person who gave it to you typed it incorrectly.
<P>
<A HREF="index.html">Kessler</A>`),
};

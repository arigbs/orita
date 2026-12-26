---
title: Unboxing Kọ́ Yorùbá
date: 2026-12-26T13:06:00+01:00
summary: >-
  Kọ́ Yorùbá is a gift for children (and adults) learning Yoruba, especially
  those who understand it but hesitate to speak. Built with generative AI, the
  app uses spaced repetition and audio clips generated with the NaijaML text to
  speech model to teach 1,000 words and phrases across five thematic groupings.
  The next goal is to let learners combine familiar expressions into short
  sentences and hear them spoken. It’s now available online as a webapp and as a
  downloadable HTML file.
collections:
  - te-ki-ina-lo-gist
heroImage: /media/posts/ko-yoruba-unboxed_1.png
heroCaption: Kọ́ Yorùbá! Unbox a new language learning experience!
draft: false
comments: true
---
Boxing day is associated with giving. 

Well, here is something to unbox if you have children, nieces, nephews or cousins who need a leg up with their Yoruba vocabulary and confidence to speak in Yoruba. Or you could send it off to those who do. 

Generative AI might be a Trojan horse but it does with a gift that lets you build things that you ordinarily might not have been able to build by yourself whether due to paucity of time, skill, funds or attention. Of course this still cost some time, skill, funds and attention, but only a fraction of what would have been required without generative coding. 

Expect issues. Out of 1,000 words, I've only managed to manually audit 200 of the words (but perfection should not stand in the way of progress....right?) and I'm neither an expert in language learning nor the Yoruba language. But I'm a keen - albeit slow - learner 😁

Text-to-speech was done with NaijaML\_TTS ([https://huggingface.co/spaces/naijaml/naijaml-tts](https://huggingface.co/spaces/naijaml/naijaml-tts)), and this would not have been possible - at least not without a lot more pain - if such a project did not exist or was not made available, so thanks to the team behind that project. 

In it's current form, Kọ́ Yorùbá works with a corpus of 1,000 words / phrases under the premise that 1,000 expressions of increasing complexity and covering 5 core thematic groupings provides sufficient material for building the base line functional agency with the language that would be sufficient for a learner to start to speak with some measure of confidence. The learning mechanic is kept very simple with the primary objective of spaced repetition and the learning of expressions alongside pronunciation. 

Moving forward, rather than expanding the vocabulary in the learning corpus, I am inclined instead to try to work on a mechanism for allowing learners to string words and phrases from the current corpus into short sentences that they can practice with, complete with effective audio renditions, all assembled on the fly. This may sound easy, but without running a real-time generative model (which is possible, but would either require robust infrastructure from the user or untenable inference cost if relying on APIs), it would need some nifty scaffolding. I believe there is more purchase to be had here for  early stage Yoruba learners so they can build confidence within a scoped vocabulary threshold that is adequate for very basic conversations before introducing them to more. 

I'm motivated to put this out because I know Yoruba language learning is becoming more and more challenging and both parents raising children in Yoruba speaking communities and those in the diaspora are faced with the problem that children don't get to learn the language organically as used to be the case in the past, and many of those who learn enough to understand most simple conversations don't find the confidence to go the extra mile and just speak it. 

Kọ́ Yorùbá won't on its own solve this problem, but hopefully it will contribute in some way and prove to be a useful addition to the different tools, platforms and strategies that people are already adopting. 

Kọ́ Yorùbá exists as a web app at [https://arigbs.github.io/orita/apps/ko-yoruba/](https://arigbs.github.io/orita/apps/ko-yoruba/) and may also be downloaded as an html file that should run on most devices.
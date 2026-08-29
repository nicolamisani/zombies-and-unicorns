/* art.js — the welcome scene, lifted verbatim from title.html.
 *
 * title.html stays exactly as it is; this is the same SVG so that the app can show it
 * without a second copy of the drawing being maintained by hand. If the drawing changes,
 * re-run the extraction rather than editing both.
 */

export const SCENE = String.raw`<svg class="art" viewBox="0 0 1340 300" role="img" aria-label="A crowd of zombies with two unicorns among them">
    <defs>
      <!-- one zombie, reused -->
      <symbol id="zed" viewBox="0 0 60 110">
        <!-- outstretched arms -->
        <path d="M14 44 L-4 40 l0 7 l18 5 Z" fill="var(--flesh-dk)"/>
        <path d="M46 47 L64 41 l0 7 l-18 6 Z" fill="var(--flesh)"/>
        <!-- torso, ragged hem -->
        <path d="M16 38 h28 v40 l-4 8 l-5 -7 l-5 8 l-5 -8 l-5 7 l-4 -8 Z" fill="var(--rag)"/>
        <path d="M16 38 h28 v9 h-28 Z" fill="var(--rag-2)"/>
        <!-- tear in the shirt -->
        <path d="M30 52 l4 9 l-6 3 Z" fill="var(--flesh-dk)"/>
        <!-- legs, uneven -->
        <rect x="19" y="82" width="8" height="26" rx="3" fill="var(--rag-2)"/>
        <rect x="34" y="80" width="8" height="28" rx="3" fill="var(--rag-2)"/>
        <!-- head, tilted -->
        <g transform="rotate(-8 30 24)">
          <ellipse cx="30" cy="24" rx="13" ry="14.5" fill="var(--flesh)"/>
          <path d="M17 22 q13 -12 26 0 q-4 -14 -13 -14 q-9 0 -13 14 Z" fill="var(--flesh-2)"/>
          <ellipse cx="25" cy="23" rx="3.1" ry="3.6" fill="var(--socket)"/>
          <ellipse cx="35" cy="23" rx="3.1" ry="3.6" fill="var(--socket)"/>
          <!-- jaw, hanging open -->
          <path d="M24 33 h12 v6 q-6 4 -12 0 Z" fill="var(--socket)"/>
          <rect x="26" y="33" width="2" height="3" fill="var(--uni-body)"/>
          <rect x="30" y="33" width="2" height="3" fill="var(--uni-body)"/>
          <rect x="34" y="33" width="2" height="3" fill="var(--uni-body)"/>
          <!-- stitched gash -->
          <path d="M20 15 l7 4" stroke="var(--blood)" stroke-width="1.6" fill="none"/>
        </g>
      </symbol>
      <!-- one unicorn, reused. only the tail and the head move (SMIL, so it survives <use>) -->
      <symbol id="uni" viewBox="0 -34 240 234">
        <!-- tail -->
        <g>
          <animateTransform attributeName="transform" type="rotate"
            values="-5 74 104; 5 74 104; -5 74 104" dur="4.6s" repeatCount="indefinite"/>
          <path d="M74 104 q-24 6 -30 30 q-3 14 4 16 q6 1 7 -10 q3 -20 21 -26 Z" fill="var(--m6)"/>
          <path d="M74 108 q-19 6 -24 26 q-2 12 4 13 q5 1 6 -9 q3 -16 16 -22 Z" fill="var(--m4)"/>
          <path d="M74 112 q-14 5 -18 21 q-2 10 3 11 q4 0 5 -8 q2 -13 12 -17 Z" fill="var(--m3)"/>
          <path d="M74 116 q-10 4 -13 16 q-1 8 3 8 q3 0 4 -6 q2 -10 8 -13 Z" fill="var(--m1)"/>
        </g>

        <!-- far legs -->
        <g fill="var(--uni-shade)">
          <path d="M96 130 l6 0 l4 58 l-7 0 Z"/>
          <path d="M152 130 l6 0 l3 58 l-7 0 Z"/>
        </g>
        <g fill="var(--hoof)"><rect x="98" y="182" width="9" height="7" rx="2.5"/>
          <rect x="153" y="182" width="9" height="7" rx="2.5"/></g>

        <!-- slim barrel -->
        <path d="M72 106 Q98 92 132 94 Q160 96 168 110 Q170 126 154 134 Q118 143 88 136 Q68 128 72 106 Z"
              fill="var(--uni-body)"/>

        <!-- near legs, slender and slightly apart -->
        <g fill="var(--uni-body)">
          <path d="M84 128 l8 0 l5 60 l-9 0 Z"/>
          <path d="M140 128 l8 0 l4 60 l-9 0 Z"/>
        </g>
        <g fill="var(--hoof)"><rect x="86" y="181" width="11" height="8" rx="3"/>
          <rect x="141" y="181" width="11" height="8" rx="3"/></g>

        <!-- neck -->
        <path d="M148 112 Q150 82 166 62 L188 72 Q178 104 162 124 Z" fill="var(--uni-body)"/>

        <!-- head group: long snout, small ears, slim horn, short crest -->
        <g>
          <animateTransform attributeName="transform" type="rotate"
            values="-2 166 92; 2.4 166 92; -2 166 92" dur="6.2s" repeatCount="indefinite"/>
          <!-- short mane crest along the neck -->
          <path d="M162 62 q16 -5 21 6 q4 10 -7 13 q-14 4 -18 -6 q-3 -9 4 -13 Z" fill="var(--m1)"/>
          <path d="M155 76 q15 -4 19 6 q4 9 -7 12 q-13 3 -16 -6 q-3 -8 4 -12 Z" fill="var(--m2)"/>
          <path d="M150 90 q13 -4 17 5 q3 8 -6 11 q-12 3 -14 -6 q-2 -7 3 -10 Z" fill="var(--m3)"/>
          <!-- long head -->
          <path d="M170 56 Q176 42 190 41 Q203 40 209 50 L224 76 Q229 86 219 90
                   Q205 94 194 85 L174 70 Q166 64 170 56 Z" fill="var(--uni-body)"/>
          <!-- muzzle tip -->
          <path d="M212 74 l12 6 q6 4 1 9 q-6 5 -13 1 q-6 -4 0 -16 Z" fill="var(--muzzle)"/>
          <circle cx="218" cy="84" r="2.2" fill="var(--eye)"/>
          <!-- ears -->
          <path d="M182 42 q-3 -16 4 -19 q7 2 6 19 Z" fill="var(--uni-body)"/>
          <path d="M197 41 q0 -15 7 -17 q6 4 3 19 Z" fill="var(--uni-body)"/>
          <path d="M184 40 q-2 -11 3 -13 q4 2 3 13 Z" fill="var(--ear-in)"/>
          <!-- forelock: hair on top of the head, falling forward -->
          <path d="M190 30 q-16 10 -19 28 q12 -3 19 -14 q5 -7 0 -14 Z" fill="var(--m1)"/>
          <path d="M196 32 q-11 9 -13 22 q9 -3 14 -12 q3 -6 -1 -10 Z" fill="var(--m3)"/>
          <!-- horn: long and slim, four bands. Moved down onto the forehead and swept
               forward, which is where a unicorn's horn sits — on the crown it reads as an
               antenna. The bands are unchanged; the group does the placing. -->
          <g transform="translate(7,18) rotate(20 195.5 30)">
            <path d="M190 30 L201 30 L199.7 14 L191.5 14 Z" fill="var(--h4)"/>
            <path d="M191.5 14 L199.7 14 L198.4 -2 L193.1 -2 Z" fill="var(--h3)"/>
            <path d="M193.1 -2 L198.4 -2 L197.2 -17 L194.6 -17 Z" fill="var(--h2)"/>
            <path d="M194.6 -17 L197.2 -17 L196 -32 Z" fill="var(--h1)"/>
          </g>
          <!-- eye -->
          <path d="M191 60 q6 -7 12 -1" stroke="var(--eye)" stroke-width="2.8" fill="none" stroke-linecap="round"/>
          <ellipse cx="196" cy="72" rx="6" ry="4" fill="var(--blush)" opacity=".5"/>
        </g>
      </symbol>
    </defs>

    <rect x="0" y="260" width="1340" height="2" fill="var(--rule)"/>

    <!-- deep row: further back, smaller and dimmer -->
    <g opacity=".3">
      <g class="shamble"><use href="#zed" x="-6" y="191" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="41" y="187" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="88" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="135" y="192" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="182" y="186" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="229" y="181" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="276" y="191" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="323" y="187" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="370" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="417" y="192" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="464" y="186" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="511" y="181" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="558" y="191" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="605" y="187" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="652" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="699" y="192" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="746" y="186" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="793" y="181" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="840" y="191" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="887" y="187" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="934" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="981" y="192" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="1028" y="186" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="1075" y="181" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="1122" y="191" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="1169" y="187" width="41" height="75"/></g>
      <g class="shamble"><use href="#zed" x="1216" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="1263" y="192" width="38" height="70"/></g>
      <g class="shamble"><use href="#zed" x="1310" y="186" width="41" height="75"/></g>
    </g>
    <!-- mid depth -->
    <g opacity=".46">
      <g class="shamble"><use href="#zed" x="24" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="78" y="184" width="42" height="77"/></g>
      <g class="shamble"><use href="#zed" x="132" y="179" width="45" height="82"/></g>
      <g class="shamble"><use href="#zed" x="188" y="182" width="43" height="79"/></g>
      <g class="shamble"><use href="#zed" x="244" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="300" y="184" width="42" height="77"/></g>
      <g class="shamble"><use href="#zed" x="352" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="654" y="182" width="43" height="79"/></g>
      <g class="shamble"><use href="#zed" x="706" y="179" width="45" height="82"/></g>
      <g class="shamble"><use href="#zed" x="760" y="184" width="42" height="77"/></g>
      <g class="shamble"><use href="#zed" x="812" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="858" y="182" width="43" height="79"/></g>
      <g class="shamble"><use href="#zed" x="1092" y="180" width="44" height="81"/></g>
      <g class="shamble"><use href="#zed" x="1146" y="184" width="42" height="77"/></g>
      <g class="shamble"><use href="#zed" x="1200" y="179" width="45" height="82"/></g>
      <g class="shamble"><use href="#zed" x="1254" y="182" width="43" height="79"/></g>
      <g class="shamble"><use href="#zed" x="1304" y="180" width="44" height="81"/></g>
    </g>
    <!-- back row -->
    <g opacity=".62">
      <g class="shamble"><use href="#zed" x="10"   y="166" width="52" height="95"/></g>
      <g class="shamble"><use href="#zed" x="90"   y="170" width="50" height="91"/></g>
      <g class="shamble"><use href="#zed" x="170"  y="166" width="52" height="95"/></g>
      <g class="shamble"><use href="#zed" x="250"  y="171" width="49" height="90"/></g>
      <g class="shamble"><use href="#zed" x="672"  y="167" width="52" height="94"/></g>
      <g class="shamble"><use href="#zed" x="782"  y="172" width="48" height="89"/></g>
      <g class="shamble"><use href="#zed" x="1100" y="168" width="51" height="93"/></g>
      <g class="shamble"><use href="#zed" x="1162" y="171" width="49" height="90"/></g>
      <g class="shamble"><use href="#zed" x="1226" y="167" width="52" height="94"/></g>
      <g class="shamble"><use href="#zed" x="1286" y="171" width="49" height="90"/></g>
    </g>
    <!-- front row -->
    <g>
      <g class="shamble"><use href="#zed" x="40"   y="150" width="62" height="111"/></g>
      <g class="shamble"><use href="#zed" x="115"  y="154" width="60" height="107"/></g>
      <g class="shamble"><use href="#zed" x="190"  y="148" width="63" height="113"/></g>
      <g class="shamble"><use href="#zed" x="262"  y="153" width="61" height="108"/></g>
      <g class="shamble"><use href="#zed" x="318"  y="149" width="62" height="112"/></g>
      <g class="shamble"><use href="#zed" x="646"  y="152" width="61" height="110"/></g>
      <g class="shamble"><use href="#zed" x="716"  y="148" width="63" height="113"/></g>
      <g class="shamble"><use href="#zed" x="796"  y="154" width="60" height="107"/></g>
      <g class="shamble"><use href="#zed" x="1112" y="151" width="61" height="110"/></g>
      <g class="shamble"><use href="#zed" x="1180" y="148" width="63" height="113"/></g>
      <g class="shamble"><use href="#zed" x="1246" y="154" width="60" height="107"/></g>
      <g class="shamble"><use href="#zed" x="1300" y="150" width="62" height="111"/></g>
    </g>

    <!-- unicorns -->
    <use href="#uni" x="360" y="46" width="270" height="225"/>
    <use href="#uni" x="890" y="106" width="195" height="162" transform="translate(1975,0) scale(-1,1)"/>
  </svg>`;

/* The same drawing after the game: the unicorns are much larger and still standing, and
 * every zombie is on the ground. Built from the same <symbol> definitions as SCENE — they
 * are lifted from it rather than copied, so the two drawings can never drift apart.
 */
const DEFS = SCENE.match(/<defs>[\s\S]*?<\/defs>/)[0];

export const SCENE_END = String.raw`<svg class="art fin" viewBox="0 -150 1340 450" role="img" aria-label="Two unicorns in the foreground, the crowd of zombies far behind them">${DEFS}
    <!-- the horde, still shambling, a long way back -->
    <g opacity=".24">
      <g class="shamble"><use href="#zed" x="-29" y="146" width="21" height="39"/></g>
      <g class="shamble"><use href="#zed" x="27" y="152" width="21" height="38"/></g>
      <g class="shamble"><use href="#zed" x="71" y="152" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="93" y="152" width="20" height="36"/></g>
      <g class="shamble"><use href="#zed" x="156" y="154" width="17" height="31"/></g>
      <g class="shamble"><use href="#zed" x="167" y="152" width="22" height="39"/></g>
      <g class="shamble"><use href="#zed" x="225" y="150" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="252" y="154" width="20" height="37"/></g>
      <g class="shamble"><use href="#zed" x="323" y="148" width="21" height="39"/></g>
      <g class="shamble"><use href="#zed" x="347" y="159" width="17" height="31"/></g>
      <g class="shamble"><use href="#zed" x="400" y="153" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="420" y="153" width="18" height="33"/></g>
      <g class="shamble"><use href="#zed" x="470" y="156" width="20" height="37"/></g>
      <g class="shamble"><use href="#zed" x="529" y="150" width="21" height="39"/></g>
      <g class="shamble"><use href="#zed" x="572" y="151" width="19" height="34"/></g>
      <g class="shamble"><use href="#zed" x="581" y="151" width="20" height="37"/></g>
      <g class="shamble"><use href="#zed" x="647" y="157" width="18" height="33"/></g>
      <g class="shamble"><use href="#zed" x="697" y="156" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="713" y="155" width="18" height="33"/></g>
      <g class="shamble"><use href="#zed" x="747" y="149" width="21" height="39"/></g>
      <g class="shamble"><use href="#zed" x="821" y="151" width="21" height="38"/></g>
      <g class="shamble"><use href="#zed" x="854" y="156" width="20" height="36"/></g>
      <g class="shamble"><use href="#zed" x="878" y="151" width="21" height="38"/></g>
      <g class="shamble"><use href="#zed" x="935" y="152" width="21" height="39"/></g>
      <g class="shamble"><use href="#zed" x="988" y="161" width="17" height="32"/></g>
      <g class="shamble"><use href="#zed" x="1011" y="155" width="21" height="38"/></g>
      <g class="shamble"><use href="#zed" x="1035" y="159" width="17" height="31"/></g>
      <g class="shamble"><use href="#zed" x="1097" y="150" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="1116" y="154" width="19" height="35"/></g>
      <g class="shamble"><use href="#zed" x="1167" y="155" width="21" height="38"/></g>
      <g class="shamble"><use href="#zed" x="1235" y="158" width="20" height="36"/></g>
      <g class="shamble"><use href="#zed" x="1247" y="157" width="17" height="32"/></g>
      <g class="shamble"><use href="#zed" x="1294" y="157" width="20" height="36"/></g>
      <g class="shamble"><use href="#zed" x="1323" y="153" width="22" height="40"/></g>
    </g>
    <g opacity=".36">
      <g class="shamble"><use href="#zed" x="-40" y="146" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="17" y="150" width="27" height="50"/></g>
      <g class="shamble"><use href="#zed" x="87" y="158" width="27" height="49"/></g>
      <g class="shamble"><use href="#zed" x="106" y="152" width="28" height="51"/></g>
      <g class="shamble"><use href="#zed" x="163" y="153" width="26" height="47"/></g>
      <g class="shamble"><use href="#zed" x="221" y="164" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="252" y="156" width="26" height="48"/></g>
      <g class="shamble"><use href="#zed" x="311" y="153" width="24" height="44"/></g>
      <g class="shamble"><use href="#zed" x="340" y="157" width="24" height="44"/></g>
      <g class="shamble"><use href="#zed" x="411" y="154" width="24" height="44"/></g>
      <g class="shamble"><use href="#zed" x="431" y="151" width="26" height="47"/></g>
      <g class="shamble"><use href="#zed" x="477" y="156" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="532" y="155" width="23" height="43"/></g>
      <g class="shamble"><use href="#zed" x="580" y="153" width="26" height="48"/></g>
      <g class="shamble"><use href="#zed" x="629" y="157" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="702" y="162" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="722" y="160" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="757" y="162" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="833" y="156" width="24" height="44"/></g>
      <g class="shamble"><use href="#zed" x="868" y="159" width="26" height="47"/></g>
      <g class="shamble"><use href="#zed" x="920" y="159" width="25" height="46"/></g>
      <g class="shamble"><use href="#zed" x="960" y="159" width="23" height="42"/></g>
      <g class="shamble"><use href="#zed" x="1023" y="160" width="25" height="46"/></g>
      <g class="shamble"><use href="#zed" x="1044" y="156" width="27" height="50"/></g>
      <g class="shamble"><use href="#zed" x="1090" y="163" width="24" height="43"/></g>
      <g class="shamble"><use href="#zed" x="1129" y="150" width="28" height="51"/></g>
      <g class="shamble"><use href="#zed" x="1214" y="151" width="26" height="47"/></g>
      <g class="shamble"><use href="#zed" x="1261" y="150" width="27" height="50"/></g>
      <g class="shamble"><use href="#zed" x="1299" y="151" width="26" height="49"/></g>
      <g class="shamble"><use href="#zed" x="1334" y="158" width="23" height="41"/></g>
    </g>
    <g opacity=".50">
      <g class="shamble"><use href="#zed" x="-24" y="163" width="29" height="53"/></g>
      <g class="shamble"><use href="#zed" x="45" y="159" width="34" height="61"/></g>
      <g class="shamble"><use href="#zed" x="68" y="155" width="34" height="62"/></g>
      <g class="shamble"><use href="#zed" x="127" y="148" width="35" height="65"/></g>
      <g class="shamble"><use href="#zed" x="200" y="166" width="29" height="53"/></g>
      <g class="shamble"><use href="#zed" x="248" y="147" width="35" height="65"/></g>
      <g class="shamble"><use href="#zed" x="297" y="151" width="34" height="62"/></g>
      <g class="shamble"><use href="#zed" x="357" y="158" width="34" height="63"/></g>
      <g class="shamble"><use href="#zed" x="421" y="163" width="30" height="55"/></g>
      <g class="shamble"><use href="#zed" x="459" y="161" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="520" y="166" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="586" y="151" width="36" height="66"/></g>
      <g class="shamble"><use href="#zed" x="619" y="160" width="30" height="55"/></g>
      <g class="shamble"><use href="#zed" x="691" y="156" width="33" height="60"/></g>
      <g class="shamble"><use href="#zed" x="727" y="155" width="34" height="62"/></g>
      <g class="shamble"><use href="#zed" x="772" y="165" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="860" y="161" width="29" height="54"/></g>
      <g class="shamble"><use href="#zed" x="899" y="165" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="947" y="161" width="30" height="55"/></g>
      <g class="shamble"><use href="#zed" x="1020" y="147" width="35" height="64"/></g>
      <g class="shamble"><use href="#zed" x="1078" y="160" width="30" height="55"/></g>
      <g class="shamble"><use href="#zed" x="1117" y="157" width="30" height="56"/></g>
      <g class="shamble"><use href="#zed" x="1185" y="163" width="31" height="57"/></g>
      <g class="shamble"><use href="#zed" x="1242" y="164" width="30" height="55"/></g>
      <g class="shamble"><use href="#zed" x="1264" y="166" width="28" height="52"/></g>
      <g class="shamble"><use href="#zed" x="1352" y="159" width="30" height="55"/></g>
    </g>

    <!-- the two that made it -->
    <use href="#uni" x="300" y="-112" width="400" height="390"/>
    <use href="#uni" x="880" y="-19" width="300" height="292" transform="translate(2060,0) scale(-1,1)"/>
  </svg>`;

/* the palette and the shamble, scoped to the scene so nothing else on the page inherits it */
export const SCENE_CSS = String.raw`
:root{
  /* deliberately one look: a night scene. every colour is painted, nothing inherited. */
  --ground:#11151D; --surface:#1A202B; --ink:#EEF2F8; --ink-2:#C2CBD8; --ink-muted:#8B96A6;
  --rule:#2A3341; --rule-strong:#3B4657;
  --accent:#7BA7E8; --accent-soft:#1B2534;
  --flesh:#7E9A5C; --flesh-2:#96B171; --flesh-dk:#5F7645;
  --rag:#4A563A; --rag-2:#5D6B49; --socket:#12180E; --blood:#7E322C;
  --uni-body:#FFFFFF; --uni-shade:#E4E7F0; --muzzle:#F6C9A6; --blush:#F3A9C4;
  --ear-in:#F3A9C4; --hoof:#C9C3DC; --eye:#2A2536;
  --m1:#E87BA6; --m2:#E8A15C; --m3:#F2CE62; --m4:#7FD6C8; --m5:#E88BA8; --m6:#A99BE0;
  --h1:#7FD6C8; --h2:#A99BE0; --h3:#F5A3C7; --h4:#F2CE62;
}
.shamble{transform-box:fill-box;transform-origin:50% 100%;animation:shamble 3.8s ease-in-out infinite}
.shamble:nth-of-type(2n){animation-duration:4.6s;animation-delay:-1.3s}
.shamble:nth-of-type(3n){animation-duration:3.2s;animation-delay:-2.4s}
.shamble:nth-of-type(5n){animation-duration:5.1s;animation-delay:-.7s}
@keyframes shamble{0%,100%{transform:rotate(-2.2deg)}50%{transform:rotate(2.2deg)}
.scene { --ground:#11151D; }
`;

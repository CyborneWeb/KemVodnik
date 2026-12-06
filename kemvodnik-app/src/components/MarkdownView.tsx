import React, { useMemo } from "react";
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
} from "react-native";
import { AlertTriangle, Info, Lightbulb } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import {
  type AlertKind,
  type InlineToken,
  parseMarkdown,
} from "../utils/markdownParser";

interface MarkdownViewProps {
  content: string;
}

function InlineTokensText({
  tokens,
  baseStyle,
}: {
  tokens: InlineToken[];
  baseStyle: TextStyle | TextStyle[];
}) {
  const { palette } = useTheme();

  return (
    <Text style={baseStyle}>
      {tokens.map((token, idx) => {
        if (token.type === "bold") {
          return (
            <Text key={idx} style={styles.bold}>
              {token.value}
            </Text>
          );
        }
        if (token.type === "italic") {
          return (
            <Text key={idx} style={styles.italic}>
              {token.value}
            </Text>
          );
        }
        if (token.type === "code") {
          return (
            <Text
              key={idx}
              style={[
                styles.inlineCode,
                {
                  backgroundColor: palette.surfaceElevated,
                  color: palette.accent,
                },
              ]}
            >
              {` ${token.value} `}
            </Text>
          );
        }
        if (token.type === "link") {
          return (
            <Text
              key={idx}
              onPress={() => Linking.openURL(token.url).catch(() => {})}
              style={[styles.link, { color: palette.infoText }]}
              accessibilityRole="link"
            >
              {token.label}
            </Text>
          );
        }
        return <React.Fragment key={idx}>{token.value}</React.Fragment>;
      })}
    </Text>
  );
}

/**
 * Theme-aware native Markdown renderer tailored for GitHub Releases notes.
 */
export function MarkdownView({ content }: MarkdownViewProps) {
  const { palette } = useTheme();
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  const getAlertColors = (kind: AlertKind) => {
    if (kind === "WARNING" || kind === "CAUTION") {
      return {
        bg: palette.warningBg,
        border: palette.warningBorder,
        text: palette.warningText,
        Icon: AlertTriangle,
      };
    }
    if (kind === "TIP") {
      return {
        bg: palette.tihGreenBg,
        border: palette.tihGreenBorder,
        text: palette.tihGreenText,
        Icon: Lightbulb,
      };
    }
    return {
      bg: palette.infoBg,
      border: palette.infoBorder,
      text: palette.infoText,
      Icon: Info,
    };
  };

  return (
    <View style={styles.root}>
      {blocks.map((block, idx) => {
        if (block.type === "hr") {
          return (
            <View
              key={idx}
              style={[styles.hr, { borderBottomColor: palette.borderStrong }]}
            />
          );
        }

        if (block.type === "heading") {
          const headingStyle =
            block.level === 1
              ? styles.h1
              : block.level === 2
                ? styles.h2
                : block.level === 3
                  ? styles.h3
                  : styles.h4;
          const color =
            block.level <= 2 ? palette.accent : palette.textPrimary;
          return (
            <View
              key={idx}
              style={[
                styles.headingWrap,
                block.level <= 2 && {
                  borderBottomColor: palette.border,
                  borderBottomWidth: 1,
                  paddingBottom: 4,
                },
              ]}
            >
              <InlineTokensText
                tokens={block.tokens}
                baseStyle={[headingStyle, { color }]}
              />
            </View>
          );
        }

        if (block.type === "alert") {
          const { bg, border, text, Icon } = getAlertColors(block.kind);
          return (
            <View
              key={idx}
              style={[
                styles.alertBox,
                { backgroundColor: bg, borderColor: border },
              ]}
            >
              <View style={styles.alertHeader}>
                <Icon size={16} color={text} strokeWidth={2.5} />
                <Text style={[styles.alertKind, { color: text }]}>
                  {block.kind}
                </Text>
              </View>
              {block.lines.map((lineTokens, lineIdx) => (
                <InlineTokensText
                  key={lineIdx}
                  tokens={lineTokens}
                  baseStyle={[styles.alertBody, { color: palette.textPrimary }]}
                />
              ))}
            </View>
          );
        }

        if (block.type === "blockquote") {
          return (
            <View
              key={idx}
              style={[
                styles.quoteBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderLeftColor: palette.accent,
                },
              ]}
            >
              {block.lines.map((lineTokens, lineIdx) => (
                <InlineTokensText
                  key={lineIdx}
                  tokens={lineTokens}
                  baseStyle={[styles.paragraph, { color: palette.textSecondary }]}
                />
              ))}
            </View>
          );
        }

        if (block.type === "bullet") {
          return (
            <View
              key={idx}
              style={[styles.listRow, { paddingLeft: block.indent * 14 }]}
            >
              <Text style={[styles.bulletDot, { color: palette.accent }]}>
                {block.indent > 0 ? "◦" : "•"}
              </Text>
              <View style={styles.listBody}>
                <InlineTokensText
                  tokens={block.tokens}
                  baseStyle={[styles.paragraph, { color: palette.textPrimary }]}
                />
              </View>
            </View>
          );
        }

        if (block.type === "ordered") {
          return (
            <View
              key={idx}
              style={[styles.listRow, { paddingLeft: block.indent * 14 }]}
            >
              <Text style={[styles.orderedMarker, { color: palette.accent }]}>
                {block.marker}
              </Text>
              <View style={styles.listBody}>
                <InlineTokensText
                  tokens={block.tokens}
                  baseStyle={[styles.paragraph, { color: palette.textPrimary }]}
                />
              </View>
            </View>
          );
        }

        if (block.type === "code") {
          return (
            <ScrollView
              key={idx}
              horizontal
              showsHorizontalScrollIndicator
              style={[
                styles.codeBlock,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              contentContainerStyle={styles.codeBlockContent}
            >
              <Text
                selectable
                style={[styles.codeBlockText, { color: palette.textPrimary }]}
              >
                {block.content}
              </Text>
            </ScrollView>
          );
        }

        return (
          <InlineTokensText
            key={idx}
            tokens={block.tokens}
            baseStyle={[styles.paragraph, { color: palette.textPrimary }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  headingWrap: {
    marginTop: 6,
  },
  h1: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
  },
  h2: {
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 23,
  },
  h3: {
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 21,
  },
  h4: {
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },
  paragraph: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 21,
  },
  bold: {
    fontWeight: "800",
  },
  italic: {
    fontStyle: "italic",
  },
  inlineCode: {
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "700",
    borderRadius: 4,
  },
  link: {
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  hr: {
    borderBottomWidth: 1,
    marginVertical: 4,
  },
  alertBox: {
    borderRadius: 10,
    borderWidth: 1.5,
    padding: 11,
    gap: 6,
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  alertKind: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  alertBody: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  quoteBox: {
    borderLeftWidth: 3.5,
    borderRadius: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 4,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bulletDot: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 21,
  },
  orderedMarker: {
    fontSize: 13,
    fontWeight: "900",
    lineHeight: 21,
    minWidth: 18,
  },
  listBody: {
    flex: 1,
  },
  codeBlock: {
    borderRadius: 9,
    borderWidth: 1,
  },
  codeBlockContent: {
    padding: 10,
  },
  codeBlockText: {
    fontFamily: "monospace",
    fontSize: 12,
    lineHeight: 18,
  },
});

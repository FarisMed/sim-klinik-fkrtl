# Synthetic reference/oracle export; WHO anthro 1.1.0 (GPL-3).
args <- commandArgs(trailingOnly=TRUE)
stopifnot(length(args)==1L, as.character(packageVersion("anthro"))=="1.1.0")
ns <- asNamespace("anthro")
sources <- c(wfa="weianthro", lhfa="lenanthro", wfl="wflanthro", wfh="wfhanthro", bmifa="bmianthro", hcfa="hcanthro")
out <- setNames(lapply(names(sources), function(indicator) {
  d <- get(paste0("growthstandards_", sources[[indicator]]), envir=ns, inherits=FALSE)
  if (indicator %in% c("wfl","wfh")) {
    stopifnot(identical(names(d), c("sex",if (indicator=="wfl") "length" else "height","l","m","s","lorh")))
    stopifnot(all(tolower(d$lorh)==if (indicator=="wfl") "l" else "h"))
    d$x <- round(d[[2]]*10)
    d <- d[d$x >= ifelse(indicator=="wfl",450,650) & d$x <= ifelse(indicator=="wfl",1100,1200),]
  } else {
    stopifnot(all(c("sex","age","l","m","s") %in% names(d)))
    d$x <- d$age
    d <- d[d$x>=0 & d$x<=1826,]
  }
  d$indicator <- indicator
  d[,c("indicator","sex","x","l","m","s")]
}), names(sources))
options(digits=17)
write.table(do.call(rbind,out),file=file.path(args[1],"tables.tsv"),sep="\t",row.names=FALSE,quote=FALSE)

# Exhaustive age coordinates, both sexes; independent public API computes expected results.
age <- out$wfa
join_m <- function(t) t$m[match(paste(age$sex,age$x),paste(t$sex,t$x))]
daily <- data.frame(group="daily",sex=age$sex,age=age$x,weight=age$m,
  height=join_m(out$lhfa),measure=ifelse(age$x<731,"l","h"),headc=join_m(out$hcfa),oedema="n")
# Every length/height coordinate and every interior half-step.
length_cases <- function(d, indicator) {
  a <- if (indicator=="wfl") 500 else 1000
  p <- if (indicator=="wfl") "l" else "h"
  full <- data.frame(group=paste0(indicator,"_grid"),sex=d$sex,age=a,weight=d$m,height=d$x/10,
    measure=p,headc=45,oedema="n")
  half <- full[d$x<max(d$x),]
  half$group <- paste0(indicator,"_half")
  half$height <- half$height+0.05
  rbind(full,half)
}
# Age, posture, sex, edema, missing values, boundaries and extreme flags.
edges <- expand.grid(sex=1:2,age=c(0,100,273,274,730,731,1000,1826,1827),
  weight=c(0.5,3.2,12.25,24,60),height=c(44.99,45,50,64.99,65,75.55,95.15,110,110.01,120,120.01),
  measure=c("l","h"),headc=c(20,35,49,65),stringsAsFactors=FALSE)
edges$group <- "edges"; edges$oedema <- "n"
missing <- expand.grid(sex=c(1,2,NA_real_),age=c(500,1000,NA_real_),weight=c(9,NA_real_),
  height=c(75,NA_real_),measure=c("l","h",NA_character_),headc=c(44,NA_real_),
  oedema=c("n","y",NA_character_),stringsAsFactors=FALSE)
missing$group <- "missing"
cases <- rbind(daily,length_cases(out$wfl,"wfl"),length_cases(out$wfh,"wfh"),
  edges[,names(daily)],missing[,names(daily)])
cases$id <- seq_len(nrow(cases))
z <- with(cases,anthro::anthro_zscores(sex=sex,age=age,weight=weight,lenhei=height,measure=measure,headc=headc,oedema=oedema))
stopifnot(nrow(z)==nrow(cases))
write.table(cbind(cases,z[,c("clenhei","c9mo_flag","zwei","zlen","zwfl","zbmi","zhc","fwei","flen","fwfl","fbmi","fhc")]),
  file=file.path(args[1],"oracle.tsv"),sep="\t",row.names=FALSE,quote=FALSE,na="NA")
writeLines(c(as.character(packageVersion("anthro")),R.version.string),file.path(args[1],"runtime.txt"))
